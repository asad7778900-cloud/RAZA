import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  AccountStatus,
  Announcement,
  AppNotification,
  AuditLog,
  ChatMessage,
  ContactSubmission,
  Conversation,
  FaqItem,
  PlatformSettings,
  PublicUser,
  SavedProject,
  SupportMessage,
  SupportTicket,
  UsageCategory,
  UsageLimits,
  UsageRecord,
  UserRole,
} from '../src/types/nexora.ts';

export interface StoredUser extends PublicUser {
  passwordHash: string;
  passwordSalt: string;
}

export interface PasswordResetRecord {
  token: string;
  uid: string;
  email: string;
  expiresAt: string;
  used: boolean;
}

export interface DatabaseState {
  users: StoredUser[];
  conversations: Conversation[];
  messages: ChatMessage[];
  projects: SavedProject[];
  usage: UsageRecord[];
  supportTickets: SupportTicket[];
  supportMessages: SupportMessage[];
  notifications: AppNotification[];
  announcements: Announcement[];
  faqs: FaqItem[];
  auditLogs: AuditLog[];
  contactSubmissions: ContactSubmission[];
  passwordResets: PasswordResetRecord[];
  settings: PlatformSettings;
}

const DEFAULT_LIMITS: UsageLimits = {
  chat: 20,
  writer: 10,
  study: 15,
  photo: 3,
  video: 0,
  productivity: 15,
};

const DEFAULT_SETTINGS: PlatformSettings = {
  maintenanceMode: false,
  timezone: 'UTC',
  dailyLimits: { ...DEFAULT_LIMITS },
  enabledTools: {
    chat: true,
    writer: true,
    study: true,
    photo: true,
    video: true,
    productivity: true,
  },
  imageProviderEnabled: false,
  videoProviderEnabled: false,
  humanSupportOnline: false,
};

const DEFAULT_FAQS: FaqItem[] = [
  {
    faqId: 'faq-1',
    category: 'General',
    order: 1,
    question: 'What is included in the free NEXORA AI plan?',
    answer:
      'Every registered account starts on the Free plan with daily server-enforced allowances across Universal AI Chat, Content Writer, Study Assistant, Photo Studio, and Productivity Tools. No payment card is required.',
  },
  {
    faqId: 'faq-2',
    category: 'Usage & Limits',
    order: 2,
    question: 'How do daily AI credits and resets work?',
    answer:
      'Usage counters reset daily according to the platform timezone configured by administrators (UTC by default). Current default allowances are 20 chat requests, 10 writer runs, 15 study sessions, 3 photo exports, and 15 productivity runs per day.',
  },
  {
    faqId: 'faq-3',
    category: 'Media Studios',
    order: 3,
    question: 'Why are AI Video Generation or Cloud Image Generation marked unavailable?',
    answer:
      'NEXORA AI uses provider-independent adapters and never simulates media generation. Browser-based Photo Studio tools (crop, resize, enhance, compress, background keying) work immediately; external cloud image/video generation becomes active only when an administrator connects a compatible provider key.',
  },
  {
    faqId: 'faq-4',
    category: 'Privacy & Data',
    order: 4,
    question: 'How are my conversations and saved projects protected?',
    answer:
      'All API keys remain exclusively on the server. Conversations, projects, and support tickets enforce strict ownership checks so other users cannot read or modify your records.',
  },
  {
    faqId: 'faq-5',
    category: 'Mobile & PWA',
    order: 5,
    question: 'Can I install NEXORA AI on Android or iOS?',
    answer:
      'Yes. NEXORA AI is an installable Progressive Web App (PWA) with offline shell caching and includes a Capacitor Android packaging guide for generating signed APKs and AAB bundles.',
  },
  {
    faqId: 'faq-6',
    category: 'Support',
    order: 6,
    question: 'What is the difference between Universal AI Chat and Live Support?',
    answer:
      'Universal AI Chat connects directly to Gemini for instant assistance. Live Support routes tickets to human support agents and administrators, clearly indicating when human agents are available.',
  },
];

const DEFAULT_ANNOUNCEMENTS: Announcement[] = [
  {
    announcementId: 'ann-welcome',
    title: 'Welcome to NEXORA AI',
    content:
      'All core text, study, writing, productivity, and browser photo studio tools are live on the Free plan with daily server-enforced credits.',
    active: true,
    createdAt: new Date().toISOString(),
  },
];

function createEmptyState(): DatabaseState {
  return {
    users: [],
    conversations: [],
    messages: [],
    projects: [],
    usage: [],
    supportTickets: [],
    supportMessages: [],
    notifications: [],
    announcements: [...DEFAULT_ANNOUNCEMENTS],
    faqs: [...DEFAULT_FAQS],
    auditLogs: [],
    contactSubmissions: [],
    passwordResets: [],
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)) as PlatformSettings,
  };
}

class NexoraStore {
  private state: DatabaseState | null = null;
  private writeQueue: Promise<void> = Promise.resolve();
  private dbPath: string;

  constructor(dbPath?: string) {
    this.dbPath = dbPath || process.env.NEXORA_DB_PATH || path.resolve(process.cwd(), 'data', 'nexora-store.json');
  }

  public setDbPathForTest(newPath: string) {
    this.dbPath = newPath;
    this.state = null;
  }

  private async ensureLoaded(): Promise<DatabaseState> {
    if (this.state) return this.state;
    try {
      const raw = await fs.readFile(this.dbPath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<DatabaseState>;
      const base = createEmptyState();
      this.state = {
        ...base,
        ...parsed,
        settings: {
          ...base.settings,
          ...(parsed.settings || {}),
          dailyLimits: {
            ...base.settings.dailyLimits,
            ...(parsed.settings?.dailyLimits || {}),
          },
          enabledTools: {
            ...base.settings.enabledTools,
            ...(parsed.settings?.enabledTools || {}),
          },
        },
        faqs: parsed.faqs && parsed.faqs.length > 0 ? parsed.faqs : base.faqs,
      };
    } catch {
      this.state = createEmptyState();
      await this.persist(this.state);
    }
    return this.state;
  }

  private async persist(nextState: DatabaseState): Promise<void> {
    const target = this.dbPath;
    const dir = path.dirname(target);
    this.writeQueue = this.writeQueue.then(async () => {
      await fs.mkdir(dir, { recursive: true });
      const tmp = `${target}.${crypto.randomBytes(6).toString('hex')}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(nextState, null, 2), 'utf-8');
      await fs.rename(tmp, target);
    });
    await this.writeQueue;
  }

  public async read<T>(fn: (state: DatabaseState) => T): Promise<T> {
    const st = await this.ensureLoaded();
    return fn(st);
  }

  public async update<T>(fn: (state: DatabaseState) => T | Promise<T>): Promise<T> {
    const st = await this.ensureLoaded();
    const result = await fn(st);
    await this.persist(st);
    return result;
  }

  public static toPublicUser(u: StoredUser): PublicUser {
    const { passwordHash: _ph, passwordSalt: _ps, ...pub } = u;
    return pub;
  }

  public static getDateKey(timezone = 'UTC'): string {
    try {
      const fmt = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
      return fmt.format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  }

  public getEffectiveLimits(user: PublicUser, settings: PlatformSettings): UsageLimits {
    return {
      chat: user.customLimits?.chat ?? settings.dailyLimits.chat,
      writer: user.customLimits?.writer ?? settings.dailyLimits.writer,
      study: user.customLimits?.study ?? settings.dailyLimits.study,
      photo: user.customLimits?.photo ?? settings.dailyLimits.photo,
      video: user.customLimits?.video ?? settings.dailyLimits.video,
      productivity: user.customLimits?.productivity ?? settings.dailyLimits.productivity,
    };
  }

  public async getUserUsageToday(uid: string): Promise<{ record: UsageRecord; limits: UsageLimits; timezone: string }> {
    return this.read((st) => {
      const user = st.users.find((u) => u.uid === uid);
      const tz = user?.preferences?.timezone || st.settings.timezone || 'UTC';
      const dateKey = NexoraStore.getDateKey(tz);
      const existing = st.usage.find((r) => r.uid === uid && r.date === dateKey);
      const record: UsageRecord = existing || {
        uid,
        date: dateKey,
        toolUsage: { chat: 0, writer: 0, study: 0, photo: 0, video: 0, productivity: 0 },
        totalRequests: 0,
        failedRequests: 0,
        estimatedTokens: 0,
      };
      const limits = user ? this.getEffectiveLimits(NexoraStore.toPublicUser(user), st.settings) : { ...st.settings.dailyLimits };
      return { record, limits, timezone: tz };
    });
  }

  public async checkAndConsumeQuota(
    uid: string,
    category: UsageCategory,
  ): Promise<{ allowed: boolean; remaining: number; limit: number; used: number; reason?: string }> {
    return this.update((st) => {
      const user = st.users.find((u) => u.uid === uid);
      if (!user) return { allowed: false, remaining: 0, limit: 0, used: 0, reason: 'Account not found.' };
      if (user.status !== 'active') {
        return { allowed: false, remaining: 0, limit: 0, used: 0, reason: 'Account is suspended or pending deletion.' };
      }
      if (st.settings.maintenanceMode && user.role !== 'admin') {
        return { allowed: false, remaining: 0, limit: 0, used: 0, reason: 'Platform is currently in maintenance mode.' };
      }
      if (st.settings.enabledTools[category] === false && user.role !== 'admin') {
        return { allowed: false, remaining: 0, limit: 0, used: 0, reason: 'This tool is currently disabled by the administrator.' };
      }

      const tz = user.preferences?.timezone || st.settings.timezone || 'UTC';
      const dateKey = NexoraStore.getDateKey(tz);
      const limits = this.getEffectiveLimits(NexoraStore.toPublicUser(user), st.settings);
      const limit = limits[category];

      let rec = st.usage.find((r) => r.uid === uid && r.date === dateKey);
      if (!rec) {
        rec = {
          uid,
          date: dateKey,
          toolUsage: { chat: 0, writer: 0, study: 0, photo: 0, video: 0, productivity: 0 },
          totalRequests: 0,
          failedRequests: 0,
          estimatedTokens: 0,
        };
        st.usage.push(rec);
      }

      const used = rec.toolUsage[category] || 0;
      if (used >= limit && user.role !== 'admin') {
        return {
          allowed: false,
          remaining: 0,
          limit,
          used,
          reason: `Daily limit reached for ${category} (${used}/${limit}). Resets at midnight (${tz}).`,
        };
      }

      rec.toolUsage[category] = used + 1;
      rec.totalRequests += 1;

      if (rec.toolUsage[category] === limit && limit > 0) {
        st.notifications.unshift({
          notificationId: `notif_${crypto.randomUUID()}`,
          ownerUid: uid,
          title: 'Daily Tool Limit Reached',
          message: `You have used all ${limit} daily ${category} credits. Credits reset at midnight (${tz}).`,
          type: 'usage',
          read: false,
          createdAt: new Date().toISOString(),
        });
      }

      return {
        allowed: true,
        remaining: Math.max(0, limit - rec.toolUsage[category]),
        limit,
        used: rec.toolUsage[category],
      };
    });
  }

  public async recordAiOutcome(uid: string, tokensDelta: number, failed: boolean): Promise<void> {
    await this.update((st) => {
      const user = st.users.find((u) => u.uid === uid);
      const tz = user?.preferences?.timezone || st.settings.timezone || 'UTC';
      const dateKey = NexoraStore.getDateKey(tz);
      const rec = st.usage.find((r) => r.uid === uid && r.date === dateKey);
      if (rec) {
        if (failed) rec.failedRequests += 1;
        rec.estimatedTokens += Math.max(0, Math.round(tokensDelta));
      }
    });
  }

  public async addAuditLog(actorUid: string, actorEmail: string, action: string, target: string, details?: string): Promise<void> {
    await this.update((st) => {
      st.auditLogs.unshift({
        logId: `log_${crypto.randomUUID()}`,
        actorUid,
        actorEmail,
        action,
        target,
        details,
        timestamp: new Date().toISOString(),
      });
      if (st.auditLogs.length > 500) {
        st.auditLogs = st.auditLogs.slice(0, 500);
      }
    });
  }

  public async createNotification(
    ownerUid: string,
    title: string,
    message: string,
    type: AppNotification['type'],
    link?: string,
  ): Promise<void> {
    await this.update((st) => {
      st.notifications.unshift({
        notificationId: `notif_${crypto.randomUUID()}`,
        ownerUid,
        title,
        message,
        type,
        read: false,
        link,
        createdAt: new Date().toISOString(),
      });
      if (st.notifications.length > 2000) {
        st.notifications = st.notifications.slice(0, 2000);
      }
    });
  }

  public async setUserRoleAndStatus(uid: string, role?: UserRole, status?: AccountStatus): Promise<PublicUser | null> {
    return this.update((st) => {
      const user = st.users.find((u) => u.uid === uid);
      if (!user) return null;
      if (role) user.role = role;
      if (status) user.status = status;
      user.updatedAt = new Date().toISOString();
      return NexoraStore.toPublicUser(user);
    });
  }
}

export const store = new NexoraStore();
export { NexoraStore };

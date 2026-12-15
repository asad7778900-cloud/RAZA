import crypto from 'node:crypto';
import express from 'express';
import {
  attachUserIfPresent,
  clearSessionCookie,
  hashPassword,
  rateLimit,
  requireAdmin,
  requireAuth,
  requireSupportOrAdmin,
  setSessionCookie,
  signSessionToken,
  verifyCsrfForCookieMutation,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth.ts';
import {
  generateProductivityContent,
  generateStudyAssistant,
  generateVideoPreProduction,
  generateWriterContent,
  getProviderStatus,
  streamChatCompletion,
} from './gemini.ts';
import { NexoraStore, store } from './store.ts';
import type {
  AccountStatus,
  TicketPriority,
  TicketStatus,
  UsageLimits,
  UserRole,
} from '../src/types/nexora.ts';

function isValidEmail(email: unknown): email is string {
  return typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isSafeAvatarUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.length > 150000) return false;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) return true;
  return false;
}

function cleanString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));
  app.use(attachUserIfPresent);

  // Health & Public Bootstrap
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'nexora-ai', timestamp: new Date().toISOString() });
  });

  app.get('/api/public/bootstrap', async (_req, res) => {
    const data = await store.read((st) => {
      const hasAdmin = st.users.some((u) => u.role === 'admin' && u.status === 'active');
      const envPasscodeConfigured = Boolean(process.env.NEXORA_ADMIN_PASSCODE && process.env.NEXORA_ADMIN_PASSCODE.trim().length > 0);
      return {
        announcements: st.announcements.filter((a) => a.active).slice(0, 5),
        faqs: [...st.faqs].sort((a, b) => a.order - b.order),
        settings: {
          maintenanceMode: st.settings.maintenanceMode,
          dailyLimits: st.settings.dailyLimits,
          enabledTools: st.settings.enabledTools,
          timezone: st.settings.timezone,
          humanSupportOnline: st.settings.humanSupportOnline,
        },
        providers: getProviderStatus(st.settings),
        adminBootstrapAvailable: !hasAdmin || envPasscodeConfigured,
        hasAdmin,
      };
    });
    res.json(data);
  });

  // Public Contact Form
  app.post('/api/public/contact', rateLimit(60_000, 10), async (req, res) => {
    if (!verifyCsrfForCookieMutation(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const name = cleanString(req.body?.name, 100);
    const email = cleanString(req.body?.email, 254).toLowerCase();
    const subject = cleanString(req.body?.subject, 160);
    const message = cleanString(req.body?.message, 4000);

    if (!name || !isValidEmail(email) || !subject || message.length < 10) {
      return res.status(400).json({ error: 'Please provide a valid name, email, subject, and message (at least 10 characters).' });
    }

    const submission = await store.update((st) => {
      const item = {
        contactId: `contact_${crypto.randomUUID()}`,
        name,
        email,
        subject,
        message,
        createdAt: new Date().toISOString(),
      };
      st.contactSubmissions.unshift(item);
      return item;
    });

    res.status(201).json({ ok: true, contactId: submission.contactId });
  });

  // Authentication Routes
  app.post('/api/auth/register', rateLimit(60_000, 15), async (req, res) => {
    if (!verifyCsrfForCookieMutation(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const displayName = cleanString(req.body?.displayName, 80);
    const email = cleanString(req.body?.email, 254).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const timezone = cleanString(req.body?.timezone, 64) || 'UTC';

    if (!displayName || displayName.length < 2) {
      return res.status(400).json({ error: 'Display name must be at least 2 characters.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
    }

    const exists = await store.read((st) => st.users.some((u) => u.email === email));
    if (exists) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const { hash, salt } = hashPassword(password);
    const now = new Date().toISOString();
    const uid = `usr_${crypto.randomUUID()}`;

    // Always assign standard 'user' role regardless of client payload
    const created = await store.update((st) => {
      const newUser = {
        uid,
        displayName,
        email,
        photoURL: '',
        role: 'user' as UserRole,
        status: 'active' as AccountStatus,
        emailVerified: false,
        passwordHash: hash,
        passwordSalt: salt,
        createdAt: now,
        updatedAt: now,
        preferences: {
          theme: 'dark' as const,
          timezone,
        },
      };
      st.users.push(newUser);
      st.notifications.unshift({
        notificationId: `notif_${crypto.randomUUID()}`,
        ownerUid: uid,
        title: 'Welcome to NEXORA AI',
        message: 'Your Free account is active. Please verify your email in Account Settings to unlock full security alerts.',
        type: 'account',
        read: false,
        link: '/app/settings',
        createdAt: now,
      });
      return NexoraStore.toPublicUser(newUser);
    });

    const token = signSessionToken(uid);
    setSessionCookie(req, res, token);
    res.status(201).json({ user: created, token });
  });

  app.post('/api/auth/login', rateLimit(60_000, 20), async (req, res) => {
    if (!verifyCsrfForCookieMutation(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const email = cleanString(req.body?.email, 254).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const found = await store.read((st) => st.users.find((u) => u.email === email));
    if (!found || !verifyPassword(password, found.passwordHash, found.passwordSalt)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (found.status === 'suspended') {
      return res.status(403).json({ error: 'This account has been suspended. Contact support for assistance.' });
    }
    if (found.status === 'deletion_requested') {
      return res.status(403).json({ error: 'This account is marked for deletion.' });
    }

    const token = signSessionToken(found.uid);
    setSessionCookie(req, res, token);
    res.json({ user: NexoraStore.toPublicUser(found), token });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req: AuthenticatedRequest, res) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    res.json({ user: req.user });
  });

  app.post('/api/auth/verify-email', requireAuth, async (req: AuthenticatedRequest, res) => {
    const updated = await store.update((st) => {
      const user = st.users.find((u) => u.uid === req.user!.uid);
      if (!user) return null;
      user.emailVerified = true;
      user.updatedAt = new Date().toISOString();
      return NexoraStore.toPublicUser(user);
    });
    res.json({ user: updated });
  });

  app.post('/api/auth/forgot-password', rateLimit(60_000, 10), async (req, res) => {
    if (!verifyCsrfForCookieMutation(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const email = cleanString(req.body?.email, 254).toLowerCase();
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const resetToken = crypto.randomBytes(16).toString('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    const matched = await store.update((st) => {
      const user = st.users.find((u) => u.email === email);
      if (!user) return false;
      st.passwordResets.push({
        token: resetToken,
        uid: user.uid,
        email,
        expiresAt,
        used: false,
      });
      return true;
    });

    // Honest behavior: no SMTP server is connected in this environment, so report clearly.
    res.json({
      ok: true,
      emailDeliveryConfigured: false,
      message: matched
        ? 'Password reset token generated on the server. Because an external SMTP email service is not configured in this environment, use the single-use verification token shown below to complete your reset.'
        : 'If an account matches that email, a reset request was processed.',
      previewResetToken: matched ? resetToken : undefined,
    });
  });

  app.post('/api/auth/reset-password', rateLimit(60_000, 10), async (req, res) => {
    if (!verifyCsrfForCookieMutation(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const token = cleanString(req.body?.token, 128);
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!token || newPassword.length < 8 || newPassword.length > 128) {
      return res.status(400).json({ error: 'Valid reset token and new password (8+ characters) are required.' });
    }

    const result = await store.update((st) => {
      const rec = st.passwordResets.find((r) => r.token === token && !r.used);
      if (!rec || Date.now() > new Date(rec.expiresAt).getTime()) {
        return { ok: false, error: 'Reset token is invalid or expired.' };
      }
      const user = st.users.find((u) => u.uid === rec.uid);
      if (!user) return { ok: false, error: 'User not found.' };
      const { hash, salt } = hashPassword(newPassword);
      user.passwordHash = hash;
      user.passwordSalt = salt;
      user.updatedAt = new Date().toISOString();
      rec.used = true;
      return { ok: true };
    });

    if (!result.ok) {
      return res.status(400).json({ error: result.error });
    }
    res.json({ ok: true, message: 'Password updated successfully. You can now sign in.' });
  });

  // First-Run Admin Bootstrap (Atomic Server-Side Claim)
  app.post('/api/auth/bootstrap-admin', rateLimit(60_000, 10), async (req: AuthenticatedRequest, res) => {
    if (!verifyCsrfForCookieMutation(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const envPasscode = process.env.NEXORA_ADMIN_PASSCODE?.trim() || '';

    const displayName = cleanString(req.body?.displayName, 80);
    const email = cleanString(req.body?.email, 254).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const outcome = await store.update((st) => {
      const hasAdmin = st.users.some((u) => u.role === 'admin' && u.status === 'active');
      const envMatches = Boolean(envPasscode && passcode && crypto.timingSafeEqual(Buffer.from(passcode), Buffer.from(envPasscode)));

      if (hasAdmin && !envMatches) {
        return { status: 403 as const, error: 'Initial administrator has already been claimed. A valid server admin passcode is required.' };
      }

      if (req.user) {
        const target = st.users.find((u) => u.uid === req.user!.uid);
        if (!target) return { status: 404 as const, error: 'Authenticated user not found.' };
        target.role = 'admin';
        target.emailVerified = true;
        target.updatedAt = new Date().toISOString();
        st.auditLogs.unshift({
          logId: `log_${crypto.randomUUID()}`,
          actorUid: target.uid,
          actorEmail: target.email,
          action: 'ADMIN_BOOTSTRAPPED',
          target: target.uid,
          details: envMatches ? 'Claimed via server passcode' : 'First-run administrator bootstrap claim',
          timestamp: new Date().toISOString(),
        });
        return { status: 200 as const, user: NexoraStore.toPublicUser(target) };
      }

      if (!displayName || !isValidEmail(email) || password.length < 8) {
        return { status: 400 as const, error: 'Provide display name, valid email, and password (8+ characters).' };
      }
      if (st.users.some((u) => u.email === email)) {
        return { status: 409 as const, error: 'An account with that email already exists. Sign in first to claim admin access.' };
      }

      const { hash, salt } = hashPassword(password);
      const now = new Date().toISOString();
      const uid = `usr_${crypto.randomUUID()}`;
      const adminUser = {
        uid,
        displayName,
        email,
        photoURL: '',
        role: 'admin' as UserRole,
        status: 'active' as AccountStatus,
        emailVerified: true,
        passwordHash: hash,
        passwordSalt: salt,
        createdAt: now,
        updatedAt: now,
        preferences: { theme: 'dark' as const, timezone: 'UTC' },
      };
      st.users.push(adminUser);
      st.auditLogs.unshift({
        logId: `log_${crypto.randomUUID()}`,
        actorUid: uid,
        actorEmail: email,
        action: 'ADMIN_BOOTSTRAPPED',
        target: uid,
        details: 'Created first-run administrator account',
        timestamp: now,
      });
      return { status: 201 as const, user: NexoraStore.toPublicUser(adminUser) };
    });

    if ('error' in outcome) {
      return res.status(outcome.status).json({ error: outcome.error });
    }
    const token = signSessionToken(outcome.user.uid);
    setSessionCookie(req, res, token);
    res.status(outcome.status).json({ user: outcome.user, token });
  });

  // Account Profile & Deletion
  app.patch('/api/account/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
    const displayName = req.body?.displayName !== undefined ? cleanString(req.body.displayName, 80) : undefined;
    const photoURL = req.body?.photoURL !== undefined ? req.body.photoURL : undefined;
    const theme = req.body?.preferences?.theme;
    const timezone = req.body?.preferences?.timezone !== undefined ? cleanString(req.body.preferences.timezone, 64) : undefined;

    if (displayName !== undefined && displayName.length < 2) {
      return res.status(400).json({ error: 'Display name must be at least 2 characters.' });
    }
    if (photoURL !== undefined && !isSafeAvatarUrl(photoURL)) {
      return res.status(400).json({ error: 'Invalid profile image URL or format.' });
    }
    if (theme !== undefined && theme !== 'dark' && theme !== 'light') {
      return res.status(400).json({ error: 'Invalid theme preference.' });
    }

    const updated = await store.update((st) => {
      const user = st.users.find((u) => u.uid === req.user!.uid);
      if (!user) return null;
      if (displayName !== undefined) user.displayName = displayName;
      if (photoURL !== undefined) user.photoURL = photoURL.trim();
      if (theme === 'dark' || theme === 'light') user.preferences.theme = theme;
      if (timezone) user.preferences.timezone = timezone;
      user.updatedAt = new Date().toISOString();
      return NexoraStore.toPublicUser(user);
    });

    res.json({ user: updated });
  });

  app.post('/api/account/delete-request', requireAuth, async (req: AuthenticatedRequest, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const immediate = Boolean(req.body?.immediate);
    const uid = req.user!.uid;

    const result = await store.update((st) => {
      const idx = st.users.findIndex((u) => u.uid === uid);
      if (idx === -1) return { ok: false, error: 'Account not found.' };
      const user = st.users[idx];
      if (!verifyPassword(password, user.passwordHash, user.passwordSalt)) {
        return { ok: false, error: 'Password confirmation failed.' };
      }

      if (immediate) {
        st.users.splice(idx, 1);
        st.conversations = st.conversations.filter((c) => c.ownerUid !== uid);
        st.messages = st.messages.filter((m) => m.ownerUid !== uid);
        st.projects = st.projects.filter((p) => p.ownerUid !== uid);
        st.notifications = st.notifications.filter((n) => n.ownerUid !== uid);
        st.usage = st.usage.filter((u) => u.uid !== uid);
        st.auditLogs.unshift({
          logId: `log_${crypto.randomUUID()}`,
          actorUid: uid,
          actorEmail: user.email,
          action: 'ACCOUNT_DELETED',
          target: uid,
          timestamp: new Date().toISOString(),
        });
        return { ok: true, deleted: true };
      }

      user.status = 'deletion_requested';
      user.updatedAt = new Date().toISOString();
      st.auditLogs.unshift({
        logId: `log_${crypto.randomUUID()}`,
        actorUid: uid,
        actorEmail: user.email,
        action: 'ACCOUNT_DELETION_REQUESTED',
        target: uid,
        timestamp: new Date().toISOString(),
      });
      return { ok: true, deleted: false };
    });

    if (!result.ok) {
      return res.status(400).json({ error: result.error });
    }
    clearSessionCookie(req, res);
    res.json(result);
  });

  // Usage & Provider Status
  app.get('/api/usage', requireAuth, async (req: AuthenticatedRequest, res) => {
    const data = await store.getUserUsageToday(req.user!.uid);
    res.json(data);
  });

  app.get('/api/providers/status', requireAuth, async (_req, res) => {
    const providers = await store.read((st) => getProviderStatus(st.settings));
    res.json({ providers });
  });

  // Conversations & Universal AI Chat
  app.get('/api/conversations', requireAuth, async (req: AuthenticatedRequest, res) => {
    const list = await store.read((st) =>
      st.conversations
        .filter((c) => c.ownerUid === req.user!.uid)
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 100),
    );
    res.json({ conversations: list });
  });

  app.post('/api/conversations', requireAuth, async (req: AuthenticatedRequest, res) => {
    const title = cleanString(req.body?.title, 120) || 'New Conversation';
    const now = new Date().toISOString();
    const conv = await store.update((st) => {
      const item = {
        conversationId: `conv_${crypto.randomUUID()}`,
        ownerUid: req.user!.uid,
        title,
        pinned: false,
        messageCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      st.conversations.unshift(item);
      return item;
    });
    res.status(201).json({ conversation: conv });
  });

  app.patch('/api/conversations/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const title = req.body?.title !== undefined ? cleanString(req.body.title, 120) : undefined;
    const pinned = typeof req.body?.pinned === 'boolean' ? req.body.pinned : undefined;

    const updated = await store.update((st) => {
      const conv = st.conversations.find((c) => c.conversationId === id && c.ownerUid === req.user!.uid);
      if (!conv) return null;
      if (title) conv.title = title;
      if (pinned !== undefined) conv.pinned = pinned;
      conv.updatedAt = new Date().toISOString();
      return conv;
    });

    if (!updated) return res.status(404).json({ error: 'Conversation not found.' });
    res.json({ conversation: updated });
  });

  app.delete('/api/conversations/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const deleted = await store.update((st) => {
      const idx = st.conversations.findIndex((c) => c.conversationId === id && c.ownerUid === req.user!.uid);
      if (idx === -1) return false;
      st.conversations.splice(idx, 1);
      st.messages = st.messages.filter((m) => !(m.conversationId === id && m.ownerUid === req.user!.uid));
      return true;
    });
    if (!deleted) return res.status(404).json({ error: 'Conversation not found.' });
    res.json({ ok: true });
  });

  app.get('/api/conversations/:id/messages', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const result = await store.read((st) => {
      const conv = st.conversations.find((c) => c.conversationId === id && c.ownerUid === req.user!.uid);
      if (!conv) return null;
      return st.messages
        .filter((m) => m.conversationId === id && m.ownerUid === req.user!.uid)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    });
    if (!result) return res.status(404).json({ error: 'Conversation not found.' });
    res.json({ messages: result });
  });

  app.post('/api/ai/chat/stream', requireAuth, rateLimit(60_000, 20), async (req: AuthenticatedRequest, res) => {
    const conversationId = cleanString(req.body?.conversationId, 128);
    const prompt = cleanString(req.body?.message, 8000);
    const regenerate = Boolean(req.body?.regenerate);

    if (!prompt) {
      return res.status(400).json({ error: 'Message content cannot be empty.' });
    }

    const uid = req.user!.uid;
    const quota = await store.checkAndConsumeQuota(uid, 'chat');
    if (!quota.allowed) {
      return res.status(429).json({ error: quota.reason });
    }

    // Ensure conversation belongs to user or create one
    const convSetup = await store.update((st) => {
      let conv = conversationId
        ? st.conversations.find((c) => c.conversationId === conversationId && c.ownerUid === uid)
        : undefined;

      const now = new Date().toISOString();
      if (!conv) {
        conv = {
          conversationId: `conv_${crypto.randomUUID()}`,
          ownerUid: uid,
          title: prompt.slice(0, 48) + (prompt.length > 48 ? '...' : ''),
          pinned: false,
          messageCount: 0,
          createdAt: now,
          updatedAt: now,
        };
        st.conversations.unshift(conv);
      }

      if (regenerate) {
        // Remove the last assistant message if regenerating
        const convMsgs = st.messages.filter((m) => m.conversationId === conv!.conversationId && m.ownerUid === uid);
        const lastMsg = convMsgs[convMsgs.length - 1];
        if (lastMsg && lastMsg.role === 'assistant') {
          st.messages = st.messages.filter((m) => m.messageId !== lastMsg.messageId);
          conv.messageCount = Math.max(0, conv.messageCount - 1);
        }
      } else {
        st.messages.push({
          messageId: `msg_${crypto.randomUUID()}`,
          conversationId: conv.conversationId,
          ownerUid: uid,
          role: 'user',
          content: prompt,
          createdAt: now,
        });
        conv.messageCount += 1;
        if (conv.title === 'New Conversation') {
          conv.title = prompt.slice(0, 48) + (prompt.length > 48 ? '...' : '');
        }
      }
      conv.updatedAt = now;

      const history = st.messages
        .filter((m) => m.conversationId === conv!.conversationId && m.ownerUid === uid)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

      return { conv, history };
    });

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    res.write(`data: ${JSON.stringify({ type: 'meta', conversationId: convSetup.conv.conversationId, quota })}\n\n`);

    let fullText = '';
    try {
      for await (const chunk of streamChatCompletion(convSetup.history, prompt)) {
        fullText += chunk;
        res.write(`data: ${JSON.stringify({ type: 'chunk', text: chunk })}\n\n`);
      }

      const assistantMsg = await store.update((st) => {
        const now = new Date().toISOString();
        const msg = {
          messageId: `msg_${crypto.randomUUID()}`,
          conversationId: convSetup.conv.conversationId,
          ownerUid: uid,
          role: 'assistant' as const,
          content: fullText,
          model: 'gemini-4-hydrogen',
          createdAt: now,
        };
        st.messages.push(msg);
        const c = st.conversations.find((x) => x.conversationId === convSetup.conv.conversationId);
        if (c) {
          c.messageCount += 1;
          c.updatedAt = now;
        }
        return msg;
      });

      await store.recordAiOutcome(uid, Math.ceil((prompt.length + fullText.length) / 4), false);
      res.write(`data: ${JSON.stringify({ type: 'done', message: assistantMsg })}\n\n`);
      res.end();
    } catch (err) {
      await store.recordAiOutcome(uid, 0, true);
      const errMsg = err instanceof Error ? err.message : 'Failed to generate AI response.';
      res.write(`data: ${JSON.stringify({ type: 'error', error: errMsg })}\n\n`);
      res.end();
    }
  });

  // AI Content Writer
  app.post('/api/ai/writer', requireAuth, rateLimit(60_000, 15), async (req: AuthenticatedRequest, res) => {
    const toolId = cleanString(req.body?.toolId, 64);
    const toolName = cleanString(req.body?.toolName, 100);
    const prompt = cleanString(req.body?.prompt, 8000);
    const style = cleanString(req.body?.style, 40) || 'Professional';
    const length = cleanString(req.body?.length, 20) || 'medium';
    const audience = cleanString(req.body?.audience, 160);

    if (!toolId || !toolName || prompt.length < 4) {
      return res.status(400).json({ error: 'Please select a writing tool and provide a prompt (4+ characters).' });
    }

    const quota = await store.checkAndConsumeQuota(req.user!.uid, 'writer');
    if (!quota.allowed) return res.status(429).json({ error: quota.reason });

    try {
      const text = await generateWriterContent({ toolName, prompt, style, length, audience });
      await store.recordAiOutcome(req.user!.uid, Math.ceil((prompt.length + text.length) / 4), false);
      res.json({ text, quota });
    } catch (err) {
      await store.recordAiOutcome(req.user!.uid, 0, true);
      res.status(502).json({ error: err instanceof Error ? err.message : 'AI generation failed.' });
    }
  });

  // AI Study Assistant
  app.post('/api/ai/study', requireAuth, rateLimit(60_000, 15), async (req: AuthenticatedRequest, res) => {
    const mode = cleanString(req.body?.mode, 32) as
      | 'qa'
      | 'explain'
      | 'notes'
      | 'summary'
      | 'practice'
      | 'quiz'
      | 'flashcards'
      | 'vocabulary'
      | 'document_qa';
    const topicOrQuestion = cleanString(req.body?.topicOrQuestion, 6000);
    const documentText = cleanString(req.body?.documentText, 18000);
    const level = cleanString(req.body?.level, 40) || 'Intermediate';

    const validModes = ['qa', 'explain', 'notes', 'summary', 'practice', 'quiz', 'flashcards', 'vocabulary', 'document_qa'];
    if (!validModes.includes(mode) || (!topicOrQuestion && !documentText)) {
      return res.status(400).json({ error: 'Select a study mode and provide a question, topic, or document.' });
    }

    const quota = await store.checkAndConsumeQuota(req.user!.uid, 'study');
    if (!quota.allowed) return res.status(429).json({ error: quota.reason });

    try {
      const output = await generateStudyAssistant({ mode, topicOrQuestion, documentText, level });
      await store.recordAiOutcome(req.user!.uid, Math.ceil((topicOrQuestion.length + output.text.length) / 4), false);
      res.json({ ...output, quota });
    } catch (err) {
      await store.recordAiOutcome(req.user!.uid, 0, true);
      res.status(502).json({ error: err instanceof Error ? err.message : 'Study generation failed.' });
    }
  });

  // AI Productivity & Creator Tools
  app.post('/api/ai/productivity', requireAuth, rateLimit(60_000, 15), async (req: AuthenticatedRequest, res) => {
    const toolId = cleanString(req.body?.toolId, 64);
    const toolName = cleanString(req.body?.toolName, 100);
    const input = cleanString(req.body?.input, 6000);
    const context = cleanString(req.body?.context, 2000);

    if (!toolId || !toolName || input.length < 4) {
      return res.status(400).json({ error: 'Select a productivity tool and enter details (4+ characters).' });
    }

    const quota = await store.checkAndConsumeQuota(req.user!.uid, 'productivity');
    if (!quota.allowed) return res.status(429).json({ error: quota.reason });

    try {
      const text = await generateProductivityContent({ toolName, input, context });
      await store.recordAiOutcome(req.user!.uid, Math.ceil((input.length + text.length) / 4), false);
      res.json({ text, quota });
    } catch (err) {
      await store.recordAiOutcome(req.user!.uid, 0, true);
      res.status(502).json({ error: err instanceof Error ? err.message : 'Productivity generation failed.' });
    }
  });

  // AI Video Studio Pre-Production (Gemini) + Video Generation Adapter
  app.post('/api/ai/video-assist', requireAuth, rateLimit(60_000, 15), async (req: AuthenticatedRequest, res) => {
    const mode = cleanString(req.body?.mode, 32) as 'script' | 'titles' | 'captions' | 'description';
    const topic = cleanString(req.body?.topic, 4000);
    const aspectRatio = cleanString(req.body?.aspectRatio, 16) || '16:9';
    const tone = cleanString(req.body?.tone, 40) || 'Clear & Engaging';

    if (!['script', 'titles', 'captions', 'description'].includes(mode) || topic.length < 4) {
      return res.status(400).json({ error: 'Select a video tool mode and describe your topic.' });
    }

    const quota = await store.checkAndConsumeQuota(req.user!.uid, 'writer');
    if (!quota.allowed) return res.status(429).json({ error: quota.reason });

    try {
      const text = await generateVideoPreProduction({ mode, topic, aspectRatio, tone });
      await store.recordAiOutcome(req.user!.uid, Math.ceil((topic.length + text.length) / 4), false);
      res.json({ text, quota });
    } catch (err) {
      await store.recordAiOutcome(req.user!.uid, 0, true);
      res.status(502).json({ error: err instanceof Error ? err.message : 'Video script generation failed.' });
    }
  });

  app.post('/api/ai/video-generate', requireAuth, async (req: AuthenticatedRequest, res) => {
    const status = await store.read((st) => getProviderStatus(st.settings));
    if (!status.videoGeneration.enabled) {
      return res.status(503).json({
        code: 'VIDEO_PROVIDER_NOT_CONFIGURED',
        error: status.videoGeneration.message,
      });
    }
    const quota = await store.checkAndConsumeQuota(req.user!.uid, 'video');
    if (!quota.allowed) return res.status(429).json({ error: quota.reason });

    return res.status(503).json({
      code: 'VIDEO_ADAPTER_PENDING_WEBHOOK',
      error: 'Video provider key detected, but external video rendering webhook URL is not attached in this deployment.',
    });
  });

  // AI Photo Studio: Usage tracking for local engine + Cloud Image Provider Adapter
  app.post('/api/photo/usage', requireAuth, async (req: AuthenticatedRequest, res) => {
    const quota = await store.checkAndConsumeQuota(req.user!.uid, 'photo');
    if (!quota.allowed) return res.status(429).json({ error: quota.reason });
    res.json({ ok: true, quota });
  });

  app.post('/api/ai/image', requireAuth, async (req: AuthenticatedRequest, res) => {
    const status = await store.read((st) => getProviderStatus(st.settings));
    if (!status.imageGeneration.enabled) {
      return res.status(503).json({
        code: 'IMAGE_PROVIDER_NOT_CONFIGURED',
        error: status.imageGeneration.message,
      });
    }
    const quota = await store.checkAndConsumeQuota(req.user!.uid, 'photo');
    if (!quota.allowed) return res.status(429).json({ error: quota.reason });

    return res.status(503).json({
      code: 'IMAGE_ADAPTER_NOT_CONNECTED',
      error: 'Cloud generative image provider requires connecting a billed image API adapter endpoint on the server.',
    });
  });

  // Saved Projects
  app.get('/api/projects', requireAuth, async (req: AuthenticatedRequest, res) => {
    const typeFilter = cleanString(req.query.type, 32);
    const list = await store.read((st) =>
      st.projects
        .filter((p) => p.ownerUid === req.user!.uid && (!typeFilter || p.type === typeFilter))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 100),
    );
    res.json({ projects: list });
  });

  app.post('/api/projects', requireAuth, async (req: AuthenticatedRequest, res) => {
    const type = cleanString(req.body?.type, 32) as 'writer' | 'study' | 'photo' | 'video' | 'productivity';
    const toolId = cleanString(req.body?.toolId, 64);
    const title = cleanString(req.body?.title, 160);
    const content = typeof req.body?.content === 'string' ? req.body.content.slice(0, 250000) : '';
    const metadata = req.body?.metadata && typeof req.body.metadata === 'object' ? req.body.metadata : undefined;

    if (!['writer', 'study', 'photo', 'video', 'productivity'].includes(type) || !title || !content) {
      return res.status(400).json({ error: 'Project type, title, and content are required.' });
    }

    const now = new Date().toISOString();
    const project = await store.update((st) => {
      const item = {
        projectId: `proj_${crypto.randomUUID()}`,
        ownerUid: req.user!.uid,
        type,
        toolId: toolId || type,
        title,
        content,
        metadata,
        createdAt: now,
        updatedAt: now,
      };
      st.projects.unshift(item);
      return item;
    });
    res.status(201).json({ project });
  });

  app.delete('/api/projects/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const deleted = await store.update((st) => {
      const idx = st.projects.findIndex((p) => p.projectId === id && p.ownerUid === req.user!.uid);
      if (idx === -1) return false;
      st.projects.splice(idx, 1);
      return true;
    });
    if (!deleted) return res.status(404).json({ error: 'Project not found.' });
    res.json({ ok: true });
  });

  // Notifications
  app.get('/api/notifications', requireAuth, async (req: AuthenticatedRequest, res) => {
    const notifications = await store.read((st) =>
      st.notifications
        .filter((n) => n.ownerUid === req.user!.uid)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 50),
    );
    res.json({ notifications });
  });

  app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    await store.update((st) => {
      const item = st.notifications.find((n) => n.notificationId === id && n.ownerUid === req.user!.uid);
      if (item) item.read = true;
    });
    res.json({ ok: true });
  });

  app.post('/api/notifications/read-all', requireAuth, async (req: AuthenticatedRequest, res) => {
    await store.update((st) => {
      for (const n of st.notifications) {
        if (n.ownerUid === req.user!.uid) n.read = true;
      }
    });
    res.json({ ok: true });
  });

  // Live Customer Support Tickets & Messaging
  app.get('/api/support/tickets', requireAuth, async (req: AuthenticatedRequest, res) => {
    const tickets = await store.read((st) => {
      if (req.user!.role === 'admin' || req.user!.role === 'support_agent') {
        return st.supportTickets.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      }
      return st.supportTickets
        .filter((t) => t.ownerUid === req.user!.uid)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    });
    res.json({ tickets });
  });

  app.post('/api/support/tickets', requireAuth, rateLimit(60_000, 10), async (req: AuthenticatedRequest, res) => {
    const subject = cleanString(req.body?.subject, 160);
    const category = cleanString(req.body?.category, 64) || 'General';
    const priority = (cleanString(req.body?.priority, 20) || 'Normal') as TicketPriority;
    const message = cleanString(req.body?.message, 4000);
    const attachmentName = cleanString(req.body?.attachmentName, 120);
    const attachmentType = cleanString(req.body?.attachmentType, 60);

    if (subject.length < 4 || message.length < 10) {
      return res.status(400).json({ error: 'Please provide a clear subject and message (at least 10 characters).' });
    }

    const now = new Date().toISOString();
    const ticketId = `tkt_${crypto.randomUUID()}`;
    const result = await store.update((st) => {
      const ticket = {
        ticketId,
        ownerUid: req.user!.uid,
        ownerName: req.user!.displayName,
        ownerEmail: req.user!.email,
        assignedAgentUid: null,
        assignedAgentName: null,
        subject,
        category,
        priority: ['Low', 'Normal', 'High', 'Urgent'].includes(priority) ? priority : 'Normal',
        status: 'Open' as TicketStatus,
        createdAt: now,
        updatedAt: now,
      };
      st.supportTickets.unshift(ticket);
      st.supportMessages.push({
        messageId: `smsg_${crypto.randomUUID()}`,
        ticketId,
        senderUid: req.user!.uid,
        senderName: req.user!.displayName,
        senderRole: req.user!.role,
        message,
        attachmentName: attachmentName || undefined,
        attachmentType: attachmentType || undefined,
        createdAt: now,
      });

      // Notify admins and support agents
      for (const staff of st.users.filter((u) => u.role === 'admin' || u.role === 'support_agent')) {
        st.notifications.unshift({
          notificationId: `notif_${crypto.randomUUID()}`,
          ownerUid: staff.uid,
          title: 'New Support Ticket',
          message: `${req.user!.displayName}: ${subject}`,
          type: 'support',
          read: false,
          link: '/app/support',
          createdAt: now,
        });
      }
      return ticket;
    });

    res.status(201).json({ ticket: result });
  });

  app.get('/api/support/tickets/:id/messages', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const isStaff = req.user!.role === 'admin' || req.user!.role === 'support_agent';

    const data = await store.read((st) => {
      const ticket = st.supportTickets.find((t) => t.ticketId === id);
      if (!ticket) return { error: 404 as const };
      if (ticket.ownerUid !== req.user!.uid && !isStaff) {
        return { error: 403 as const };
      }
      const messages = st.supportMessages
        .filter((m) => m.ticketId === id && (isStaff || !m.isInternalNote))
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      return { ticket, messages };
    });

    if ('error' in data && data.error) {
      return res.status(data.error).json({ error: data.error === 404 ? 'Ticket not found.' : 'Access denied.' });
    }
    res.json(data);
  });

  app.post('/api/support/tickets/:id/messages', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const message = cleanString(req.body?.message, 4000);
    const isStaff = req.user!.role === 'admin' || req.user!.role === 'support_agent';
    const isInternalNote = isStaff && Boolean(req.body?.isInternalNote);
    const attachmentName = cleanString(req.body?.attachmentName, 120);
    const attachmentType = cleanString(req.body?.attachmentType, 60);

    if (!message) return res.status(400).json({ error: 'Reply message cannot be empty.' });

    const outcome = await store.update((st) => {
      const ticket = st.supportTickets.find((t) => t.ticketId === id);
      if (!ticket) return { error: 404 as const };
      if (ticket.ownerUid !== req.user!.uid && !isStaff) return { error: 403 as const };

      const now = new Date().toISOString();
      const msg = {
        messageId: `smsg_${crypto.randomUUID()}`,
        ticketId: id,
        senderUid: req.user!.uid,
        senderName: req.user!.displayName,
        senderRole: req.user!.role,
        message,
        isInternalNote,
        attachmentName: attachmentName || undefined,
        attachmentType: attachmentType || undefined,
        createdAt: now,
      };
      st.supportMessages.push(msg);
      ticket.updatedAt = now;

      if (!isInternalNote) {
        if (isStaff && ticket.status === 'Open') {
          ticket.status = 'Waiting for User';
        } else if (!isStaff && ticket.status === 'Waiting for User') {
          ticket.status = 'In Progress';
        }
        if (isStaff && ticket.ownerUid !== req.user!.uid) {
          st.notifications.unshift({
            notificationId: `notif_${crypto.randomUUID()}`,
            ownerUid: ticket.ownerUid,
            title: 'Support Ticket Reply',
            message: `New reply on "${ticket.subject}"`,
            type: 'support',
            read: false,
            link: '/app/support',
            createdAt: now,
          });
        }
      }
      return { msg, ticket };
    });

    if ('error' in outcome && outcome.error) {
      return res.status(outcome.error).json({ error: outcome.error === 404 ? 'Ticket not found.' : 'Access denied.' });
    }
    res.status(201).json(outcome);
  });

  app.patch('/api/support/tickets/:id/status', requireSupportOrAdmin, async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const status = cleanString(req.body?.status, 32) as TicketStatus;
    const validStatuses: TicketStatus[] = ['Open', 'In Progress', 'Waiting for User', 'Resolved', 'Closed'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid ticket status.' });
    }

    const updated = await store.update((st) => {
      const ticket = st.supportTickets.find((t) => t.ticketId === id);
      if (!ticket) return null;
      ticket.status = status;
      ticket.updatedAt = new Date().toISOString();
      st.notifications.unshift({
        notificationId: `notif_${crypto.randomUUID()}`,
        ownerUid: ticket.ownerUid,
        title: 'Ticket Status Updated',
        message: `"${ticket.subject}" is now ${status}.`,
        type: 'support',
        read: false,
        link: '/app/support',
        createdAt: ticket.updatedAt,
      });
      return ticket;
    });
    if (!updated) return res.status(404).json({ error: 'Ticket not found.' });
    res.json({ ticket: updated });
  });

  // Protected Admin Routes
  app.get('/api/admin/overview', requireAdmin, async (_req, res) => {
    const overview = await store.read((st) => {
      const todayKey = NexoraStore.getDateKey(st.settings.timezone);
      const monthPrefix = todayKey.slice(0, 7);
      const now = Date.now();
      const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;

      const totalUsers = st.users.length;
      const activeUsers = st.users.filter((u) => u.status === 'active').length;
      const newRegistrations7d = st.users.filter((u) => new Date(u.createdAt).getTime() >= sevenDaysAgo).length;

      let totalAiRequests = 0;
      let dailyUsage = 0;
      let monthlyUsage = 0;
      let failedAiRequests = 0;
      let totalEstimatedTokens = 0;

      for (const u of st.usage) {
        totalAiRequests += u.totalRequests;
        failedAiRequests += u.failedRequests;
        totalEstimatedTokens += u.estimatedTokens;
        if (u.date === todayKey) dailyUsage += u.totalRequests;
        if (u.date.startsWith(monthPrefix)) monthlyUsage += u.totalRequests;
      }

      const estimatedApiCostUsd = Number(((totalEstimatedTokens / 1_000_000) * 0.3).toFixed(4));
      const storageBytes = Buffer.byteLength(JSON.stringify(st), 'utf-8');
      const openTickets = st.supportTickets.filter((t) => t.status !== 'Resolved' && t.status !== 'Closed').length;

      return {
        totalUsers,
        activeUsers,
        newRegistrations7d,
        totalAiRequests,
        dailyUsage,
        monthlyUsage,
        failedAiRequests,
        storageKb: Math.round(storageBytes / 1024),
        estimatedApiCostUsd,
        openTickets,
        totalProjects: st.projects.length,
        totalConversations: st.conversations.length,
        providers: getProviderStatus(st.settings),
      };
    });
    res.json(overview);
  });

  app.get('/api/admin/users', requireAdmin, async (_req, res) => {
    const users = await store.read((st) => st.users.map((u) => NexoraStore.toPublicUser(u)));
    res.json({ users });
  });

  app.patch('/api/admin/users/:uid', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const { uid } = req.params;
    const role = req.body?.role as UserRole | undefined;
    const status = req.body?.status as AccountStatus | undefined;
    const customLimits = req.body?.customLimits as Partial<UsageLimits> | undefined;

    if (role && !['user', 'support_agent', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role.' });
    }
    if (status && !['active', 'suspended', 'deletion_requested'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }

    const updated = await store.update((st) => {
      const target = st.users.find((u) => u.uid === uid);
      if (!target) return null;
      if (role) target.role = role;
      if (status) target.status = status;
      if (customLimits && typeof customLimits === 'object') {
        target.customLimits = {
          ...(target.customLimits || {}),
          ...(typeof customLimits.chat === 'number' ? { chat: Math.max(0, customLimits.chat) } : {}),
          ...(typeof customLimits.writer === 'number' ? { writer: Math.max(0, customLimits.writer) } : {}),
          ...(typeof customLimits.study === 'number' ? { study: Math.max(0, customLimits.study) } : {}),
          ...(typeof customLimits.photo === 'number' ? { photo: Math.max(0, customLimits.photo) } : {}),
          ...(typeof customLimits.video === 'number' ? { video: Math.max(0, customLimits.video) } : {}),
          ...(typeof customLimits.productivity === 'number' ? { productivity: Math.max(0, customLimits.productivity) } : {}),
        };
      }
      target.updatedAt = new Date().toISOString();
      st.auditLogs.unshift({
        logId: `log_${crypto.randomUUID()}`,
        actorUid: req.user!.uid,
        actorEmail: req.user!.email,
        action: 'USER_UPDATED',
        target: target.email,
        details: `role=${target.role}, status=${target.status}`,
        timestamp: target.updatedAt,
      });
      return NexoraStore.toPublicUser(target);
    });

    if (!updated) return res.status(404).json({ error: 'User not found.' });
    res.json({ user: updated });
  });

  app.get('/api/admin/ai-config', requireAdmin, async (_req, res) => {
    const data = await store.read((st) => ({
      settings: st.settings,
      providers: getProviderStatus(st.settings),
    }));
    res.json(data);
  });

  app.patch('/api/admin/ai-config', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const updated = await store.update((st) => {
      if (typeof req.body?.maintenanceMode === 'boolean') {
        st.settings.maintenanceMode = req.body.maintenanceMode;
      }
      if (typeof req.body?.humanSupportOnline === 'boolean') {
        st.settings.humanSupportOnline = req.body.humanSupportOnline;
      }
      if (typeof req.body?.imageProviderEnabled === 'boolean') {
        st.settings.imageProviderEnabled = req.body.imageProviderEnabled;
      }
      if (typeof req.body?.videoProviderEnabled === 'boolean') {
        st.settings.videoProviderEnabled = req.body.videoProviderEnabled;
      }
      if (typeof req.body?.timezone === 'string' && req.body.timezone.trim()) {
        st.settings.timezone = req.body.timezone.trim().slice(0, 64);
      }
      if (req.body?.dailyLimits && typeof req.body.dailyLimits === 'object') {
        const dl = req.body.dailyLimits;
        for (const k of ['chat', 'writer', 'study', 'photo', 'video', 'productivity'] as const) {
          if (typeof dl[k] === 'number' && dl[k] >= 0) {
            st.settings.dailyLimits[k] = Math.floor(dl[k]);
          }
        }
      }
      if (req.body?.enabledTools && typeof req.body.enabledTools === 'object') {
        for (const k of ['chat', 'writer', 'study', 'photo', 'video', 'productivity']) {
          if (typeof req.body.enabledTools[k] === 'boolean') {
            st.settings.enabledTools[k] = req.body.enabledTools[k];
          }
        }
      }
      st.auditLogs.unshift({
        logId: `log_${crypto.randomUUID()}`,
        actorUid: req.user!.uid,
        actorEmail: req.user!.email,
        action: 'PLATFORM_CONFIG_UPDATED',
        target: 'settings',
        details: `maintenance=${st.settings.maintenanceMode}`,
        timestamp: new Date().toISOString(),
      });
      return st.settings;
    });
    res.json({ settings: updated, providers: getProviderStatus(updated) });
  });

  app.patch('/api/admin/tickets/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const assignedAgentUid = req.body?.assignedAgentUid !== undefined ? cleanString(req.body.assignedAgentUid, 128) : undefined;
    const priority = req.body?.priority as TicketPriority | undefined;
    const status = req.body?.status as TicketStatus | undefined;

    const updated = await store.update((st) => {
      const ticket = st.supportTickets.find((t) => t.ticketId === id);
      if (!ticket) return null;
      if (assignedAgentUid !== undefined) {
        if (!assignedAgentUid) {
          ticket.assignedAgentUid = null;
          ticket.assignedAgentName = null;
        } else {
          const agent = st.users.find((u) => u.uid === assignedAgentUid && (u.role === 'admin' || u.role === 'support_agent'));
          if (agent) {
            ticket.assignedAgentUid = agent.uid;
            ticket.assignedAgentName = agent.displayName;
          }
        }
      }
      if (priority && ['Low', 'Normal', 'High', 'Urgent'].includes(priority)) {
        ticket.priority = priority;
      }
      if (status && ['Open', 'In Progress', 'Waiting for User', 'Resolved', 'Closed'].includes(status)) {
        ticket.status = status;
      }
      ticket.updatedAt = new Date().toISOString();
      st.auditLogs.unshift({
        logId: `log_${crypto.randomUUID()}`,
        actorUid: req.user!.uid,
        actorEmail: req.user!.email,
        action: 'TICKET_UPDATED',
        target: ticket.ticketId,
        details: `status=${ticket.status}, priority=${ticket.priority}`,
        timestamp: ticket.updatedAt,
      });
      return ticket;
    });

    if (!updated) return res.status(404).json({ error: 'Ticket not found.' });
    res.json({ ticket: updated });
  });

  app.get('/api/admin/announcements', requireAdmin, async (_req, res) => {
    const announcements = await store.read((st) => st.announcements);
    res.json({ announcements });
  });

  app.post('/api/admin/announcements', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const title = cleanString(req.body?.title, 120);
    const content = cleanString(req.body?.content, 1000);
    if (!title || !content) return res.status(400).json({ error: 'Title and content are required.' });

    const created = await store.update((st) => {
      const now = new Date().toISOString();
      const item = {
        announcementId: `ann_${crypto.randomUUID()}`,
        title,
        content,
        active: true,
        createdAt: now,
      };
      st.announcements.unshift(item);
      for (const u of st.users) {
        st.notifications.unshift({
          notificationId: `notif_${crypto.randomUUID()}`,
          ownerUid: u.uid,
          title: item.title,
          message: item.content,
          type: 'announcement',
          read: false,
          createdAt: now,
        });
      }
      st.auditLogs.unshift({
        logId: `log_${crypto.randomUUID()}`,
        actorUid: req.user!.uid,
        actorEmail: req.user!.email,
        action: 'ANNOUNCEMENT_CREATED',
        target: item.title,
        timestamp: now,
      });
      return item;
    });
    res.status(201).json({ announcement: created });
  });

  app.patch('/api/admin/announcements/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const active = Boolean(req.body?.active);
    const updated = await store.update((st) => {
      const item = st.announcements.find((a) => a.announcementId === id);
      if (!item) return null;
      item.active = active;
      return item;
    });
    if (!updated) return res.status(404).json({ error: 'Announcement not found.' });
    res.json({ announcement: updated });
  });

  app.delete('/api/admin/announcements/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    await store.update((st) => {
      st.announcements = st.announcements.filter((a) => a.announcementId !== id);
    });
    res.json({ ok: true });
  });

  app.post('/api/admin/faqs', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const question = cleanString(req.body?.question, 200);
    const answer = cleanString(req.body?.answer, 2000);
    const category = cleanString(req.body?.category, 60) || 'General';
    if (!question || !answer) return res.status(400).json({ error: 'Question and answer are required.' });

    const created = await store.update((st) => {
      const item = {
        faqId: `faq_${crypto.randomUUID()}`,
        question,
        answer,
        category,
        order: st.faqs.length + 1,
      };
      st.faqs.push(item);
      st.auditLogs.unshift({
        logId: `log_${crypto.randomUUID()}`,
        actorUid: req.user!.uid,
        actorEmail: req.user!.email,
        action: 'FAQ_ADDED',
        target: item.question,
        timestamp: new Date().toISOString(),
      });
      return item;
    });
    res.status(201).json({ faq: created });
  });

  app.delete('/api/admin/faqs/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    await store.update((st) => {
      st.faqs = st.faqs.filter((f) => f.faqId !== id);
    });
    res.json({ ok: true });
  });

  app.get('/api/admin/audit-logs', requireAdmin, async (_req, res) => {
    const logs = await store.read((st) => st.auditLogs.slice(0, 200));
    res.json({ logs });
  });

  return app;
}

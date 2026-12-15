export type UserRole = 'user' | 'support_agent' | 'admin';
export type AccountStatus = 'active' | 'suspended' | 'deletion_requested';

export type UsageCategory = 'chat' | 'writer' | 'study' | 'photo' | 'video' | 'productivity';

export interface UsageLimits {
  chat: number;
  writer: number;
  study: number;
  photo: number;
  video: number;
  productivity: number;
}

export interface UserPreferences {
  theme: 'dark' | 'light';
  timezone: string;
}

export interface PublicUser {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  role: UserRole;
  status: AccountStatus;
  emailVerified: boolean;
  customLimits?: Partial<UsageLimits>;
  createdAt: string;
  updatedAt: string;
  preferences: UserPreferences;
}

export interface Conversation {
  conversationId: string;
  ownerUid: string;
  title: string;
  pinned: boolean;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  messageId: string;
  conversationId: string;
  ownerUid: string;
  role: 'user' | 'assistant';
  content: string;
  model?: string;
  createdAt: string;
}

export type ProjectType = 'writer' | 'study' | 'photo' | 'video' | 'productivity';

export interface SavedProject {
  projectId: string;
  ownerUid: string;
  type: ProjectType;
  toolId: string;
  title: string;
  content: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface UsageRecord {
  uid: string;
  date: string;
  toolUsage: UsageLimits;
  totalRequests: number;
  failedRequests: number;
  estimatedTokens: number;
}

export type TicketStatus = 'Open' | 'In Progress' | 'Waiting for User' | 'Resolved' | 'Closed';
export type TicketPriority = 'Low' | 'Normal' | 'High' | 'Urgent';

export interface SupportTicket {
  ticketId: string;
  ownerUid: string;
  ownerName: string;
  ownerEmail: string;
  assignedAgentUid: string | null;
  assignedAgentName: string | null;
  subject: string;
  category: string;
  priority: TicketPriority;
  status: TicketStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SupportMessage {
  messageId: string;
  ticketId: string;
  senderUid: string;
  senderName: string;
  senderRole: UserRole;
  message: string;
  isInternalNote?: boolean;
  attachmentName?: string;
  attachmentType?: string;
  createdAt: string;
}

export interface AppNotification {
  notificationId: string;
  ownerUid: string;
  title: string;
  message: string;
  type: 'support' | 'usage' | 'account' | 'announcement';
  read: boolean;
  link?: string;
  createdAt: string;
}

export interface Announcement {
  announcementId: string;
  title: string;
  content: string;
  active: boolean;
  createdAt: string;
}

export interface FaqItem {
  faqId: string;
  question: string;
  answer: string;
  category: string;
  order: number;
}

export interface AuditLog {
  logId: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  target: string;
  details?: string;
  timestamp: string;
}

export interface PlatformSettings {
  maintenanceMode: boolean;
  timezone: string;
  dailyLimits: UsageLimits;
  enabledTools: Record<string, boolean>;
  imageProviderEnabled: boolean;
  videoProviderEnabled: boolean;
  humanSupportOnline: boolean;
}

export interface ProviderStatus {
  geminiText: {
    configured: boolean;
    model: string;
    label: string;
  };
  photoLocalEngine: {
    configured: boolean;
    label: string;
  };
  imageGeneration: {
    configured: boolean;
    enabled: boolean;
    providerName: string;
    message: string;
  };
  videoGeneration: {
    configured: boolean;
    enabled: boolean;
    providerName: string;
    message: string;
  };
  googleAuth: {
    configured: boolean;
    message: string;
  };
}

export interface ContactSubmission {
  contactId: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}

export const WRITER_TOOLS = [
  { id: 'youtube_script', name: 'YouTube Script Writer', description: 'Structured hooks, talking points, B-roll cues, and outro CTAs.' },
  { id: 'blog_writer', name: 'Blog Writer', description: 'Long-form structured blog articles with clear headings and takeaways.' },
  { id: 'article_writer', name: 'Article Writer', description: 'Editorial and journalistic articles with balanced tone.' },
  { id: 'seo_title', name: 'SEO Title Generator', description: 'Search-optimized headlines balanced for clarity and click-through.' },
  { id: 'seo_description', name: 'SEO Description Generator', description: 'Concise meta descriptions tailored to search intent.' },
  { id: 'social_caption', name: 'Social Media Captions', description: 'Platform-ready captions for LinkedIn, X, and Instagram.' },
  { id: 'product_description', name: 'Product Descriptions', description: 'Benefit-driven product copy highlighting specs and use cases.' },
  { id: 'email_writer', name: 'Email Writer', description: 'Clear outreach, lifecycle, and executive communication drafts.' },
  { id: 'business_description', name: 'Business Descriptions', description: 'Company profiles, elevator pitches, and directory summaries.' },
  { id: 'story_writer', name: 'Story Writer', description: 'Narrative fiction and brand storytelling drafts.' },
  { id: 'content_rewriter', name: 'Content Rewriter', description: 'Reframe existing copy for clarity, brevity, or tone.' },
  { id: 'grammar_improvement', name: 'Grammar Improvement', description: 'Proofread syntax, punctuation, and flow without losing voice.' },
  { id: 'summarizer', name: 'Summarizer', description: 'Distill dense drafts or transcripts into actionable executive bullets.' },
  { id: 'hashtag_generator', name: 'Hashtag Generator', description: 'Relevant topic tags grouped by reach and specificity.' },
] as const;

export const PRODUCTIVITY_TOOLS = [
  { id: 'business_name', name: 'Business Name Generator', category: 'Strategy', description: 'Memorable brand name ideas with positioning rationale.' },
  { id: 'startup_idea', name: 'Startup Idea Assistant', category: 'Strategy', description: 'Problem statements, target users, and MVP scope validation.' },
  { id: 'resume_builder', name: 'Resume Builder', category: 'Career', description: 'Impact-oriented experience bullets and summary statements.' },
  { id: 'cover_letter', name: 'Cover Letter Writer', category: 'Career', description: 'Tailored role applications aligned to job requirements.' },
  { id: 'marketing_assistant', name: 'Marketing Assistant', category: 'Growth', description: 'Campaign angles, messaging matrices, and channel plans.' },
  { id: 'product_copy', name: 'Product Description Generator', category: 'Growth', description: 'Feature-to-benefit breakdowns for storefronts and launches.' },
  { id: 'thumbnail_concept', name: 'Thumbnail Concept Generator', category: 'Creator', description: 'Visual composition briefs, focal hierarchy, and short overlay text.' },
  { id: 'social_planner', name: 'Social Media Planner', category: 'Creator', description: 'Weekly publishing cadences across formats and pillars.' },
  { id: 'email_assistant', name: 'Email Assistant', category: 'Operations', description: 'Fast replies, follow-ups, and stakeholder status updates.' },
  { id: 'project_planner', name: 'Project Planner', category: 'Operations', description: 'Milestone breakdowns, dependencies, and risk checklists.' },
  { id: 'productivity_assistant', name: 'Productivity Assistant', category: 'Operations', description: 'Time-blocking schedules, prioritization matrices, and SOP outlines.' },
] as const;

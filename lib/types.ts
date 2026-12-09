export type BotShape =
  | 'circle'
  | 'pill'
  | 'pentagon'
  | 'triangle'
  | 'scallop'
  | 'organic'
  | 'square'
  | 'blob';

export interface HermesBot {
  id: string;
  name: string;
  description: string;
  model?: string;
  avatarUrl?: string;
  color: string;
  shape: BotShape;
  isDefault?: boolean;
  group?: 'Work' | 'Life' | string;
  lastMessagePreview?: string;
  lastActivityAt?: string;
  status?: 'idle' | 'working' | 'offline';
  capabilities?: {
    tools?: boolean;
    approvals?: boolean;
    jobs?: boolean;
    skills?: boolean;
    vision?: boolean;
    streaming?: boolean;
  };
}

export interface HermesSession {
  id: string;
  key?: string;
  title: string;
  botId: string;
  updatedAt?: string;
  createdAt?: string;
  messageCount?: number;
  preview?: string;
}

export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
  size: number;
}

export interface ToolCallItem {
  id: string;
  name: string;
  arguments?: string;
  status: 'running' | 'completed' | 'error';
  summary?: string;
}

export interface PendingApproval {
  id: string;
  runId: string;
  botId: string;
  sessionId?: string;
  toolName: string;
  description: string;
  command?: string;
  arguments?: Record<string, unknown>;
  createdAt?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  reasoning?: string;
  createdAt: string;
  attachments?: ChatAttachment[];
  toolCalls?: ToolCallItem[];
  status?: 'streaming' | 'done' | 'stopped' | 'error';
  errorText?: string;
}

export interface HermesJob {
  id: string;
  name: string;
  schedule: string;
  enabled: boolean;
  lastRunAt?: string;
  nextRunAt?: string;
  description?: string;
}

export interface HermesSkill {
  name: string;
  description?: string;
  enabled?: boolean;
  source?: string;
}

export interface GatewayHealth {
  ok: boolean;
  configured: boolean;
  status: 'connected' | 'unconfigured' | 'unreachable' | 'unauthorized';
  version?: string;
  gatewayHost?: string;
  error?: string;
}

export interface GatewayBootstrapData {
  health: GatewayHealth;
  bots: HermesBot[];
  models: string[];
  capabilities: {
    approvals: boolean;
    jobs: boolean;
    skills: boolean;
    sessions: boolean;
    attachments: boolean;
    stopRun: boolean;
  };
}

export interface BotStateData {
  botId: string;
  sessions: HermesSession[];
  jobs: HermesJob[];
  skills: HermesSkill[];
  approvals: PendingApproval[];
  supports: {
    jobs: boolean;
    skills: boolean;
    approvals: boolean;
    sessions: boolean;
  };
}

export interface AuthSessionState {
  authenticated: boolean;
  mode: 'env' | 'claimed' | 'unclaimed';
}

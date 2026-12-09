import { getDeterministicBotColor } from '@/lib/theme';
import type {
  BotShape,
  BotStateData,
  ChatMessage,
  GatewayBootstrapData,
  GatewayHealth,
  HermesBot,
  HermesJob,
  HermesSession,
  HermesSkill,
  PendingApproval,
} from '@/lib/types';

const BOT_SHAPES: BotShape[] = [
  'circle',
  'pill',
  'pentagon',
  'triangle',
  'scallop',
  'organic',
  'square',
  'blob',
];

function deterministicShape(seed: string): BotShape {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 33 + seed.charCodeAt(i)) >>> 0;
  }
  return BOT_SHAPES[hash % BOT_SHAPES.length];
}

export function getGatewayConfig(): { baseUrl: string; apiKey: string } | null {
  const rawUrl = process.env.HERMES_GATEWAY_URL?.trim();
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const baseUrl = rawUrl.replace(/\/+$/, '');
    const apiKey = process.env.HERMES_API_KEY?.trim() || '';
    return { baseUrl, apiKey };
  } catch {
    return null;
  }
}

export function isSafeSegment(value: string): boolean {
  return /^[a-zA-Z0-9._:@-]+$/.test(value);
}

export function getProfilePathPrefix(botId: string): string {
  if (!botId || botId === 'default' || botId === 'hermes') return '';
  if (!isSafeSegment(botId)) return '';
  return `/p/${encodeURIComponent(botId)}`;
}

export function buildGatewayHeaders(apiKey: string, extra?: Record<string, string>): HeadersInit {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...extra,
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  return headers;
}

async function fetchJsonWithTimeout(
  url: string,
  apiKey: string,
  options: RequestInit = {},
  timeoutMs = 8000
): Promise<{ ok: boolean; status: number; data: unknown }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      headers: buildGatewayHeaders(
        apiKey,
        options.headers as Record<string, string> | undefined
      ),
      cache: 'no-store',
      signal: controller.signal,
    });
    const text = await res.text();
    let data: unknown = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

function normalizeAvatarUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const trimmed = raw.trim();
  if (trimmed.startsWith('data:image/')) return trimmed;
  return `/api/hermes/asset?src=${encodeURIComponent(trimmed)}`;
}

function normalizeBotRecord(raw: Record<string, unknown>, idx: number): HermesBot {
  const id = String(raw.id || raw.profile || raw.slug || raw.name || `profile-${idx}`);
  const name = String(raw.display_name || raw.displayName || raw.name || raw.profile || id);
  const description = String(raw.description || raw.role || raw.tagline || raw.model || '');
  const model = typeof raw.model === 'string' ? raw.model : undefined;
  const color =
    typeof raw.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw.color)
      ? raw.color
      : getDeterministicBotColor(id);
  const rawCaps =
    raw.capabilities && typeof raw.capabilities === 'object'
      ? (raw.capabilities as Record<string, unknown>)
      : {};
  const group =
    typeof raw.group === 'string'
      ? raw.group
      : typeof raw.category === 'string'
        ? raw.category
        : undefined;

  return {
    id,
    name,
    description,
    model,
    avatarUrl: normalizeAvatarUrl(raw.avatar_url || raw.avatarUrl || raw.avatar || raw.icon_url),
    color,
    shape: id === 'default' || id === 'hermes' || idx === 0 ? 'circle' : deterministicShape(id),
    isDefault: Boolean(raw.is_default || raw.default || id === 'default' || idx === 0),
    group,
    lastMessagePreview:
      typeof raw.last_message_preview === 'string'
        ? raw.last_message_preview
        : typeof raw.preview === 'string'
          ? raw.preview
          : undefined,
    lastActivityAt:
      typeof raw.last_activity_at === 'string'
        ? raw.last_activity_at
        : typeof raw.updated_at === 'string'
          ? raw.updated_at
          : undefined,
    status: raw.status === 'working' || raw.active_run ? 'working' : 'idle',
    capabilities: {
      tools: rawCaps.tools !== false,
      approvals: Boolean(rawCaps.approvals),
      jobs: Boolean(rawCaps.jobs),
      skills: Boolean(rawCaps.skills),
      vision: Boolean(rawCaps.vision),
      streaming: rawCaps.streaming !== false,
    },
  };
}

export async function fetchGatewayBootstrap(): Promise<GatewayBootstrapData> {
  const cfg = getGatewayConfig();
  if (!cfg) {
    return {
      health: {
        ok: false,
        configured: false,
        status: 'unconfigured',
        error: 'HERMES_GATEWAY_URL is not configured on the server.',
      },
      bots: [],
      models: [],
      capabilities: {
        approvals: false,
        jobs: false,
        skills: false,
        sessions: false,
        attachments: true,
        stopRun: true,
      },
    };
  }

  let healthRes: { ok: boolean; status: number; data: unknown };
  try {
    healthRes = await fetchJsonWithTimeout(`${cfg.baseUrl}/health/detailed`, cfg.apiKey);
    if (!healthRes.ok && healthRes.status === 404) {
      healthRes = await fetchJsonWithTimeout(`${cfg.baseUrl}/health`, cfg.apiKey);
    }
  } catch (err) {
    return {
      health: {
        ok: false,
        configured: true,
        status: 'unreachable',
        gatewayHost: new URL(cfg.baseUrl).host,
        error:
          err instanceof Error && err.name === 'AbortError'
            ? 'Gateway health check timed out.'
            : 'Could not reach Hermes gateway.',
      },
      bots: [],
      models: [],
      capabilities: {
        approvals: false,
        jobs: false,
        skills: false,
        sessions: false,
        attachments: true,
        stopRun: true,
      },
    };
  }

  if (healthRes.status === 401 || healthRes.status === 403) {
    return {
      health: {
        ok: false,
        configured: true,
        status: 'unauthorized',
        gatewayHost: new URL(cfg.baseUrl).host,
        error: 'Gateway rejected HERMES_API_KEY (401/403).',
      },
      bots: [],
      models: [],
      capabilities: {
        approvals: false,
        jobs: false,
        skills: false,
        sessions: false,
        attachments: true,
        stopRun: true,
      },
    };
  }

  const healthObj =
    healthRes.data && typeof healthRes.data === 'object'
      ? (healthRes.data as Record<string, unknown>)
      : {};

  const health: GatewayHealth = {
    ok: healthRes.ok,
    configured: true,
    status: healthRes.ok ? 'connected' : 'unreachable',
    version: typeof healthObj.version === 'string' ? healthObj.version : undefined,
    gatewayHost: new URL(cfg.baseUrl).host,
  };

  // Fetch models, capabilities, profiles in parallel
  const [modelsResult, capsResult, profilesResult] = await Promise.allSettled([
    fetchJsonWithTimeout(`${cfg.baseUrl}/v1/models`, cfg.apiKey),
    fetchJsonWithTimeout(`${cfg.baseUrl}/v1/capabilities`, cfg.apiKey),
    fetchJsonWithTimeout(`${cfg.baseUrl}/api/profiles`, cfg.apiKey),
  ]);

  const models: string[] = [];
  if (modelsResult.status === 'fulfilled' && modelsResult.value.ok) {
    const mData = modelsResult.value.data as Record<string, unknown> | null;
    const arr = Array.isArray(mData?.data)
      ? mData.data
      : Array.isArray(mData?.models)
        ? mData.models
        : Array.isArray(modelsResult.value.data)
          ? modelsResult.value.data
          : [];
    for (const item of arr) {
      if (typeof item === 'string') models.push(item);
      else if (item && typeof item === 'object' && typeof (item as Record<string, unknown>).id === 'string') {
        models.push(String((item as Record<string, unknown>).id));
      }
    }
  }

  let capsObj: Record<string, unknown> = {};
  if (capsResult.status === 'fulfilled' && capsResult.value.ok && capsResult.value.data && typeof capsResult.value.data === 'object') {
    capsObj = capsResult.value.data as Record<string, unknown>;
  }

  let bots: HermesBot[] = [];
  if (profilesResult.status === 'fulfilled' && profilesResult.value.ok) {
    const pData = profilesResult.value.data;
    const list = Array.isArray(pData)
      ? pData
      : pData && typeof pData === 'object'
        ? ((pData as Record<string, unknown>).profiles as unknown[]) ||
          ((pData as Record<string, unknown>).items as unknown[]) ||
          ((pData as Record<string, unknown>).data as unknown[]) ||
          []
        : [];
    bots = list
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((item, idx) => normalizeBotRecord(item, idx));
  }

  // Fallback for single-profile Hermes api_server.py where /api/profiles may be absent
  if (bots.length === 0 && health.ok) {
    const defaultName =
      typeof healthObj.agent_name === 'string'
        ? healthObj.agent_name
        : typeof healthObj.profile === 'string'
          ? healthObj.profile
          : 'Hermes Agent';
    const defaultModel =
      typeof healthObj.model === 'string' ? healthObj.model : models[0] || undefined;

    bots = [
      {
        id: 'default',
        name: defaultName,
        description: defaultModel ? `Model: ${defaultModel}` : 'Primary Hermes gateway agent',
        model: defaultModel,
        color: getDeterministicBotColor('default'),
        shape: 'circle',
        isDefault: true,
        status: 'idle',
        capabilities: {
          tools: capsObj.tools !== false,
          approvals: Boolean(capsObj.approvals ?? true),
          jobs: Boolean(capsObj.jobs ?? true),
          skills: Boolean(capsObj.skills ?? true),
          vision: Boolean(capsObj.vision ?? true),
          streaming: true,
        },
      },
    ];
  }

  // Hydrate latest session preview per bot for sidebar / mobile list
  await Promise.allSettled(
    bots.slice(0, 12).map(async (bot) => {
      const prefix = getProfilePathPrefix(bot.id);
      try {
        const sRes = await fetchJsonWithTimeout(
          `${cfg.baseUrl}${prefix}/api/sessions?limit=1`,
          cfg.apiKey,
          {},
          3500
        );
        if (sRes.ok && sRes.data) {
          const arr = Array.isArray(sRes.data)
            ? sRes.data
            : ((sRes.data as Record<string, unknown>).sessions as unknown[]) ||
              ((sRes.data as Record<string, unknown>).items as unknown[]) ||
              [];
          const latest = arr[0] as Record<string, unknown> | undefined;
          if (latest) {
            const preview =
              typeof latest.preview === 'string'
                ? latest.preview
                : typeof latest.last_message === 'string'
                  ? latest.last_message
                  : typeof latest.title === 'string'
                    ? latest.title
                    : undefined;
            if (preview && !bot.lastMessagePreview) bot.lastMessagePreview = preview;
            const ts =
              typeof latest.updated_at === 'string'
                ? latest.updated_at
                : typeof latest.created_at === 'string'
                  ? latest.created_at
                  : undefined;
            if (ts && !bot.lastActivityAt) bot.lastActivityAt = ts;
          }
        }
      } catch {
        // Non-fatal
      }
    })
  );

  return {
    health,
    bots,
    models,
    capabilities: {
      approvals: capsObj.approvals !== false,
      jobs: capsObj.jobs !== false,
      skills: capsObj.skills !== false,
      sessions: capsObj.sessions !== false,
      attachments: capsObj.vision !== false,
      stopRun: true,
    },
  };
}

export async function fetchBotState(botId: string): Promise<BotStateData> {
  const cfg = getGatewayConfig();
  if (!cfg || !isSafeSegment(botId)) {
    return {
      botId,
      sessions: [],
      jobs: [],
      skills: [],
      approvals: [],
      supports: { jobs: false, skills: false, approvals: false, sessions: false },
    };
  }

  const prefix = getProfilePathPrefix(botId);

  const [sessionsRes, jobsRes, skillsRes, approvalsRes] = await Promise.allSettled([
    fetchJsonWithTimeout(`${cfg.baseUrl}${prefix}/api/sessions?limit=40`, cfg.apiKey),
    fetchJsonWithTimeout(`${cfg.baseUrl}${prefix}/api/jobs`, cfg.apiKey),
    fetchJsonWithTimeout(`${cfg.baseUrl}${prefix}/api/skills`, cfg.apiKey),
    fetchJsonWithTimeout(`${cfg.baseUrl}${prefix}/api/approval/pending`, cfg.apiKey),
  ]);

  const sessions: HermesSession[] = [];
  let supportsSessions = false;
  if (sessionsRes.status === 'fulfilled' && sessionsRes.value.ok) {
    supportsSessions = true;
    const raw = sessionsRes.value.data;
    const arr = Array.isArray(raw)
      ? raw
      : raw && typeof raw === 'object'
        ? ((raw as Record<string, unknown>).sessions as unknown[]) ||
          ((raw as Record<string, unknown>).items as unknown[]) ||
          ((raw as Record<string, unknown>).data as unknown[]) ||
          []
        : [];
    for (const item of arr) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Record<string, unknown>;
      const id = String(r.id || r.session_id || '');
      if (!id) continue;
      sessions.push({
        id,
        key: typeof r.session_key === 'string' ? r.session_key : typeof r.key === 'string' ? r.key : undefined,
        title: String(r.title || r.name || r.preview || 'Conversation'),
        botId,
        updatedAt: typeof r.updated_at === 'string' ? r.updated_at : typeof r.created_at === 'string' ? r.created_at : undefined,
        createdAt: typeof r.created_at === 'string' ? r.created_at : undefined,
        messageCount: typeof r.message_count === 'number' ? r.message_count : undefined,
        preview: typeof r.preview === 'string' ? r.preview : typeof r.last_message === 'string' ? r.last_message : undefined,
      });
    }
  }

  const jobs: HermesJob[] = [];
  let supportsJobs = false;
  if (jobsRes.status === 'fulfilled' && jobsRes.value.ok) {
    supportsJobs = true;
    const raw = jobsRes.value.data;
    const arr = Array.isArray(raw)
      ? raw
      : raw && typeof raw === 'object'
        ? ((raw as Record<string, unknown>).jobs as unknown[]) ||
          ((raw as Record<string, unknown>).items as unknown[]) ||
          ((raw as Record<string, unknown>).crons as unknown[]) ||
          []
        : [];
    for (const item of arr) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Record<string, unknown>;
      const id = String(r.id || r.job_id || '');
      if (!id) continue;
      jobs.push({
        id,
        name: String(r.name || r.title || r.prompt || 'Scheduled routine'),
        schedule: String(r.schedule || r.cron || r.schedule_display || r.interval || ''),
        enabled: r.enabled !== undefined ? Boolean(r.enabled) : r.paused !== undefined ? !Boolean(r.paused) : true,
        lastRunAt: typeof r.last_run_at === 'string' ? r.last_run_at : undefined,
        nextRunAt: typeof r.next_run_at === 'string' ? r.next_run_at : undefined,
        description: typeof r.description === 'string' ? r.description : undefined,
      });
    }
  }

  const skills: HermesSkill[] = [];
  let supportsSkills = false;
  if (skillsRes.status === 'fulfilled' && skillsRes.value.ok) {
    supportsSkills = true;
    const raw = skillsRes.value.data;
    const arr = Array.isArray(raw)
      ? raw
      : raw && typeof raw === 'object'
        ? ((raw as Record<string, unknown>).skills as unknown[]) ||
          ((raw as Record<string, unknown>).items as unknown[]) ||
          []
        : [];
    for (const item of arr) {
      if (typeof item === 'string') {
        skills.push({ name: item, enabled: true });
      } else if (item && typeof item === 'object') {
        const r = item as Record<string, unknown>;
        skills.push({
          name: String(r.name || r.id || 'Skill'),
          description: typeof r.description === 'string' ? r.description : undefined,
          enabled: r.enabled !== false,
          source: typeof r.source === 'string' ? r.source : undefined,
        });
      }
    }
  }

  const approvals: PendingApproval[] = [];
  let supportsApprovals = false;
  if (approvalsRes.status === 'fulfilled' && approvalsRes.value.ok) {
    supportsApprovals = true;
    const raw = approvalsRes.value.data;
    const arr = Array.isArray(raw)
      ? raw
      : raw && typeof raw === 'object'
        ? ((raw as Record<string, unknown>).pending as unknown[]) ||
          ((raw as Record<string, unknown>).approvals as unknown[]) ||
          ((raw as Record<string, unknown>).items as unknown[]) ||
          []
        : [];
    for (const item of arr) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Record<string, unknown>;
      const id = String(r.id || r.approval_id || r.run_id || '');
      const runId = String(r.run_id || r.id || '');
      if (!id && !runId) continue;
      approvals.push({
        id: id || runId,
        runId: runId || id,
        botId,
        sessionId: typeof r.session_id === 'string' ? r.session_id : undefined,
        toolName: String(r.tool_name || r.tool || 'Tool action'),
        description: String(r.description || r.reason || r.summary || 'Tool execution awaits your approval'),
        command: typeof r.command === 'string' ? r.command : undefined,
        arguments: r.arguments && typeof r.arguments === 'object' ? (r.arguments as Record<string, unknown>) : undefined,
        createdAt: typeof r.created_at === 'string' ? r.created_at : undefined,
      });
    }
  }

  return {
    botId,
    sessions,
    jobs,
    skills,
    approvals,
    supports: {
      jobs: supportsJobs,
      skills: supportsSkills,
      approvals: supportsApprovals,
      sessions: supportsSessions,
    },
  };
}

export async function fetchSessionMessages(
  botId: string,
  sessionId: string
): Promise<ChatMessage[]> {
  const cfg = getGatewayConfig();
  if (!cfg || !isSafeSegment(botId) || !isSafeSegment(sessionId)) return [];

  const prefix = getProfilePathPrefix(botId);
  const res = await fetchJsonWithTimeout(
    `${cfg.baseUrl}${prefix}/api/sessions/${encodeURIComponent(sessionId)}/messages?limit=200&order=oldest`,
    cfg.apiKey
  );

  if (!res.ok || !res.data) return [];

  const rawList = Array.isArray(res.data)
    ? res.data
    : ((res.data as Record<string, unknown>).messages as unknown[]) ||
      ((res.data as Record<string, unknown>).items as unknown[]) ||
      [];

  const messages: ChatMessage[] = [];
  for (let i = 0; i < rawList.length; i += 1) {
    const item = rawList[i];
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const roleRaw = String(r.role || 'assistant');
    if (roleRaw !== 'user' && roleRaw !== 'assistant' && roleRaw !== 'system' && roleRaw !== 'tool') {
      continue;
    }

    let content = '';
    if (typeof r.content === 'string') {
      content = r.content;
    } else if (Array.isArray(r.content)) {
      content = r.content
        .map((part) => {
          if (typeof part === 'string') return part;
          if (part && typeof part === 'object' && typeof (part as Record<string, unknown>).text === 'string') {
            return String((part as Record<string, unknown>).text);
          }
          return '';
        })
        .filter(Boolean)
        .join('\n');
    }

    if (roleRaw === 'tool' && !content) continue;

    messages.push({
      id: String(r.id || `msg-${sessionId}-${i}`),
      role: roleRaw,
      content,
      reasoning: typeof r.reasoning_content === 'string' ? r.reasoning_content : undefined,
      createdAt:
        typeof r.created_at === 'string'
          ? r.created_at
          : typeof r.timestamp === 'string'
            ? r.timestamp
            : new Date().toISOString(),
      status: 'done',
    });
  }

  return messages;
}

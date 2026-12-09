import { NextRequest, NextResponse } from 'next/server';
import { isRequestAuthenticated, verifySameOriginCsrf } from '@/lib/auth';
import {
  buildGatewayHeaders,
  getGatewayConfig,
  getProfilePathPrefix,
  isSafeSegment,
} from '@/lib/hermes';

interface IncomingAttachment {
  name?: string;
  mimeType?: string;
  dataUrl?: string;
}

interface IncomingChatBody {
  botId?: string;
  sessionId?: string;
  sessionKey?: string;
  model?: string;
  messages?: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>;
  attachments?: IncomingAttachment[];
}

export async function POST(req: NextRequest) {
  if (!(await isRequestAuthenticated(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!verifySameOriginCsrf(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const cfg = getGatewayConfig();
  if (!cfg) {
    return NextResponse.json(
      { error: 'HERMES_GATEWAY_URL is not configured on the server.' },
      { status: 503 }
    );
  }

  let body: IncomingChatBody;
  try {
    body = (await req.json()) as IncomingChatBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const botId = body.botId || 'default';
  if (!isSafeSegment(botId)) {
    return NextResponse.json({ error: 'Invalid bot identifier.' }, { status: 400 });
  }

  const sessionId = body.sessionId && isSafeSegment(body.sessionId) ? body.sessionId : undefined;
  const sessionKey = body.sessionKey && isSafeSegment(body.sessionKey) ? body.sessionKey : undefined;

  const incomingMessages = Array.isArray(body.messages) ? body.messages : [];
  if (incomingMessages.length === 0) {
    return NextResponse.json({ error: 'Messages array is required.' }, { status: 400 });
  }

  const attachments = Array.isArray(body.attachments) ? body.attachments : [];
  const formattedMessages = incomingMessages.map((msg, idx) => {
    const isLastUser = idx === incomingMessages.length - 1 && msg.role === 'user';
    if (!isLastUser || attachments.length === 0) {
      return { role: msg.role, content: msg.content };
    }

    const parts: Array<Record<string, unknown>> = [];
    if (msg.content) {
      parts.push({ type: 'text', text: msg.content });
    }
    for (const att of attachments) {
      if (
        typeof att.dataUrl === 'string' &&
        att.dataUrl.startsWith('data:image/')
      ) {
        parts.push({
          type: 'image_url',
          image_url: { url: att.dataUrl },
        });
      } else if (typeof att.dataUrl === 'string' && att.name) {
        // Inline text attachment if small data URL or plain content
        parts.push({
          type: 'text',
          text: `[Attached file: ${att.name}]`,
        });
      }
    }
    return {
      role: msg.role,
      content: parts.length > 0 ? parts : msg.content,
    };
  });

  const prefix = getProfilePathPrefix(botId);
  const upstreamUrl = `${cfg.baseUrl}${prefix}/v1/chat/completions`;

  const extraHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
  };
  if (sessionId) extraHeaders['X-Hermes-Session-Id'] = sessionId;
  if (sessionKey) extraHeaders['X-Hermes-Session-Key'] = sessionKey;

  const upstreamPayload: Record<string, unknown> = {
    messages: formattedMessages,
    stream: true,
  };
  if (body.model) upstreamPayload.model = body.model;
  if (sessionId) upstreamPayload.session_id = sessionId;

  const abortController = new AbortController();
  req.signal.addEventListener('abort', () => abortController.abort(), { once: true });

  let upstreamRes: Response;
  try {
    upstreamRes = await fetch(upstreamUrl, {
      method: 'POST',
      headers: buildGatewayHeaders(cfg.apiKey, extraHeaders),
      body: JSON.stringify(upstreamPayload),
      signal: abortController.signal,
      cache: 'no-store',
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error && err.name === 'AbortError'
            ? 'Request cancelled.'
            : 'Could not connect to Hermes gateway.',
      },
      { status: 502 }
    );
  }

  if (!upstreamRes.ok || !upstreamRes.body) {
    const errText = await upstreamRes.text().catch(() => '');
    return NextResponse.json(
      { error: errText || `Gateway returned HTTP ${upstreamRes.status}` },
      { status: upstreamRes.status || 502 }
    );
  }

  const resolvedSessionId =
    upstreamRes.headers.get('x-hermes-session-id') || sessionId || undefined;
  const resolvedRunId =
    upstreamRes.headers.get('x-hermes-run-id') || undefined;

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const sendLine = (obj: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(obj)}\n`));
      };

      if (resolvedSessionId || resolvedRunId) {
        sendLine({
          type: 'meta',
          sessionId: resolvedSessionId,
          runId: resolvedRunId,
        });
      }

      const reader = upstreamRes.body!.getReader();
      let buffer = '';
      let currentEvent = 'message';

      const processBlock = (block: string) => {
        const lines = block.split(/\r?\n/);
        let eventName = currentEvent;
        const dataLines: string[] = [];

        for (const line of lines) {
          if (line.startsWith('event:')) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataLines.push(line.slice(5).trimStart());
          }
        }

        if (dataLines.length === 0) return;
        const rawData = dataLines.join('\n').trim();
        if (!rawData) return;
        if (rawData === '[DONE]') {
          sendLine({ type: 'done' });
          return;
        }

        let parsed: Record<string, unknown> | null = null;
        try {
          parsed = JSON.parse(rawData) as Record<string, unknown>;
        } catch {
          sendLine({ type: 'delta', text: rawData });
          return;
        }

        const runIdFromBody =
          typeof parsed.run_id === 'string' ? parsed.run_id : undefined;
        const sessFromBody =
          typeof parsed.session_id === 'string' ? parsed.session_id : undefined;
        if (runIdFromBody || sessFromBody) {
          sendLine({
            type: 'meta',
            runId: runIdFromBody,
            sessionId: sessFromBody,
          });
        }

        if (
          eventName === 'hermes.tool.progress' ||
          eventName === 'tool.progress' ||
          parsed.type === 'tool.progress'
        ) {
          sendLine({
            type: 'tool',
            id: String(parsed.tool_call_id || parsed.id || parsed.tool || 'tool'),
            name: String(parsed.tool_name || parsed.tool || parsed.name || 'Tool'),
            status:
              parsed.status === 'error' || parsed.error
                ? 'error'
                : parsed.status === 'completed' || parsed.done
                  ? 'completed'
                  : 'running',
            summary:
              typeof parsed.summary === 'string'
                ? parsed.summary
                : typeof parsed.message === 'string'
                  ? parsed.message
                  : undefined,
          });
          return;
        }

        if (eventName === 'approval.request' || parsed.type === 'approval.request') {
          sendLine({
            type: 'approval',
            approval: {
              id: String(parsed.approval_id || parsed.id || parsed.run_id || 'approval'),
              runId: String(parsed.run_id || resolvedRunId || ''),
              botId,
              sessionId: sessFromBody || resolvedSessionId,
              toolName: String(parsed.tool_name || parsed.tool || 'Action'),
              description: String(
                parsed.description || parsed.reason || 'Awaiting approval before continuing.'
              ),
              command: typeof parsed.command === 'string' ? parsed.command : undefined,
              arguments:
                parsed.arguments && typeof parsed.arguments === 'object'
                  ? (parsed.arguments as Record<string, unknown>)
                  : undefined,
            },
          });
          return;
        }

        if (eventName === 'hermes.status' || parsed.type === 'hermes.status') {
          if (typeof parsed.status === 'string' || typeof parsed.message === 'string') {
            sendLine({
              type: 'status',
              text: String(parsed.message || parsed.status),
            });
          }
          return;
        }

        // Standard OpenAI-style chat completion chunk
        const choices = Array.isArray(parsed.choices) ? parsed.choices : [];
        const first = choices[0] as Record<string, unknown> | undefined;
        const delta =
          first && first.delta && typeof first.delta === 'object'
            ? (first.delta as Record<string, unknown>)
            : undefined;

        if (delta) {
          if (typeof delta.reasoning_content === 'string' && delta.reasoning_content) {
            sendLine({ type: 'reasoning', text: delta.reasoning_content });
          }
          if (typeof delta.content === 'string' && delta.content) {
            sendLine({ type: 'delta', text: delta.content });
          }
          if (Array.isArray(delta.tool_calls)) {
            for (const tc of delta.tool_calls) {
              if (!tc || typeof tc !== 'object') continue;
              const t = tc as Record<string, unknown>;
              const fn =
                t.function && typeof t.function === 'object'
                  ? (t.function as Record<string, unknown>)
                  : undefined;
              const name = typeof fn?.name === 'string' ? fn.name : undefined;
              if (name) {
                sendLine({
                  type: 'tool',
                  id: String(t.id || `tc-${t.index ?? 0}`),
                  name,
                  status: 'running',
                });
              }
            }
          }
        } else if (typeof parsed.content === 'string' && parsed.content) {
          sendLine({ type: 'delta', text: parsed.content });
        }

        if (first && first.finish_reason && first.finish_reason !== null) {
          sendLine({ type: 'done', reason: String(first.finish_reason) });
        }
      };

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const blocks = buffer.split(/\r?\n\r?\n/);
          buffer = blocks.pop() ?? '';
          for (const block of blocks) {
            if (block.trim()) processBlock(block);
          }
        }
        if (buffer.trim()) processBlock(buffer);
        sendLine({ type: 'done' });
      } catch (err) {
        if (!(err instanceof Error && err.name === 'AbortError')) {
          sendLine({
            type: 'error',
            error: err instanceof Error ? err.message : 'Stream interrupted.',
          });
        }
      } finally {
        controller.close();
      }
    },
    cancel() {
      abortController.abort();
    },
  });

  return new NextResponse(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}

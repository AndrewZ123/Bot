import { NextRequest, NextResponse } from 'next/server';
import { isRequestAuthenticated, verifySameOriginCsrf } from '@/lib/auth';
import {
  buildGatewayHeaders,
  getGatewayConfig,
  getProfilePathPrefix,
  isSafeSegment,
} from '@/lib/hermes';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ jobId: string }> }
) {
  if (!(await isRequestAuthenticated(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!verifySameOriginCsrf(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const cfg = getGatewayConfig();
  if (!cfg) {
    return NextResponse.json({ error: 'Gateway not configured.' }, { status: 503 });
  }

  const { jobId } = await context.params;
  let body: { botId?: string; enabled?: boolean };
  try {
    body = (await req.json()) as { botId?: string; enabled?: boolean };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }

  const botId = body.botId || 'default';
  if (!isSafeSegment(jobId) || !isSafeSegment(botId) || typeof body.enabled !== 'boolean') {
    return NextResponse.json({ error: 'Invalid job payload.' }, { status: 400 });
  }

  const prefix = getProfilePathPrefix(botId);
  try {
    let res = await fetch(
      `${cfg.baseUrl}${prefix}/api/jobs/${encodeURIComponent(jobId)}`,
      {
        method: 'PATCH',
        headers: buildGatewayHeaders(cfg.apiKey, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ enabled: body.enabled }),
      }
    );

    if (res.status === 404 || res.status === 405) {
      const action = body.enabled ? 'resume' : 'pause';
      res = await fetch(
        `${cfg.baseUrl}${prefix}/api/crons/${encodeURIComponent(jobId)}/${action}`,
        {
          method: 'POST',
          headers: buildGatewayHeaders(cfg.apiKey),
        }
      );
    }

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return NextResponse.json(
        { error: text || `Failed to update job (${res.status}).` },
        { status: res.status }
      );
    }

    return NextResponse.json({ ok: true, enabled: body.enabled });
  } catch {
    return NextResponse.json({ error: 'Could not reach Hermes gateway.' }, { status: 502 });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ jobId: string }> }
) {
  if (!(await isRequestAuthenticated(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!verifySameOriginCsrf(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const cfg = getGatewayConfig();
  if (!cfg) {
    return NextResponse.json({ error: 'Gateway not configured.' }, { status: 503 });
  }

  const { jobId } = await context.params;
  const botId = req.nextUrl.searchParams.get('botId') || 'default';
  if (!isSafeSegment(jobId) || !isSafeSegment(botId)) {
    return NextResponse.json({ error: 'Invalid identifier.' }, { status: 400 });
  }

  const prefix = getProfilePathPrefix(botId);
  try {
    const res = await fetch(
      `${cfg.baseUrl}${prefix}/api/jobs/${encodeURIComponent(jobId)}/run`,
      {
        method: 'POST',
        headers: buildGatewayHeaders(cfg.apiKey),
      }
    );
    if (!res.ok) {
      return NextResponse.json({ error: `Failed to trigger job (${res.status}).` }, { status: res.status });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Could not reach Hermes gateway.' }, { status: 502 });
  }
}

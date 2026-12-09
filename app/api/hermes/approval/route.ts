import { NextRequest, NextResponse } from 'next/server';
import { isRequestAuthenticated, verifySameOriginCsrf } from '@/lib/auth';
import {
  buildGatewayHeaders,
  getGatewayConfig,
  getProfilePathPrefix,
  isSafeSegment,
} from '@/lib/hermes';

const VALID_CHOICES = new Set(['once', 'session', 'always', 'deny']);

export async function POST(req: NextRequest) {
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

  let body: { botId?: string; runId?: string; approvalId?: string; choice?: string };
  try {
    body = (await req.json()) as { botId?: string; runId?: string; approvalId?: string; choice?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }

  const botId = body.botId || 'default';
  const runId = body.runId || body.approvalId || '';
  const choice = body.choice || '';

  if (!isSafeSegment(botId) || !isSafeSegment(runId) || !VALID_CHOICES.has(choice)) {
    return NextResponse.json({ error: 'Invalid approval parameters.' }, { status: 400 });
  }

  const prefix = getProfilePathPrefix(botId);
  const primaryUrl = `${cfg.baseUrl}${prefix}/v1/runs/${encodeURIComponent(runId)}/approval`;

  try {
    let res = await fetch(primaryUrl, {
      method: 'POST',
      headers: buildGatewayHeaders(cfg.apiKey, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        decision: choice,
        choice,
        approval_id: body.approvalId || runId,
      }),
    });

    if (res.status === 404) {
      res = await fetch(`${cfg.baseUrl}${prefix}/api/approval/respond`, {
        method: 'POST',
        headers: buildGatewayHeaders(cfg.apiKey, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          approval_id: body.approvalId || runId,
          run_id: runId,
          choice,
          approved: choice !== 'deny',
        }),
      });
    }

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return NextResponse.json(
        { error: text || `Approval request failed (${res.status}).` },
        { status: res.status }
      );
    }

    return NextResponse.json({ ok: true, choice });
  } catch {
    return NextResponse.json({ error: 'Could not reach Hermes gateway.' }, { status: 502 });
  }
}

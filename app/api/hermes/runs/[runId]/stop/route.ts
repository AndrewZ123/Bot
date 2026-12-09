import { NextRequest, NextResponse } from 'next/server';
import { isRequestAuthenticated, verifySameOriginCsrf } from '@/lib/auth';
import {
  buildGatewayHeaders,
  getGatewayConfig,
  getProfilePathPrefix,
  isSafeSegment,
} from '@/lib/hermes';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ runId: string }> }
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

  const { runId } = await context.params;
  const botId = req.nextUrl.searchParams.get('botId') || 'default';
  if (!isSafeSegment(runId) || !isSafeSegment(botId)) {
    return NextResponse.json({ error: 'Invalid identifier.' }, { status: 400 });
  }

  const prefix = getProfilePathPrefix(botId);
  try {
    const res = await fetch(
      `${cfg.baseUrl}${prefix}/v1/runs/${encodeURIComponent(runId)}/stop`,
      {
        method: 'POST',
        headers: buildGatewayHeaders(cfg.apiKey),
      }
    );
    if (!res.ok) {
      return NextResponse.json({ ok: false, status: res.status }, { status: res.status });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Failed to stop run.' }, { status: 502 });
  }
}

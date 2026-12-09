import { NextRequest, NextResponse } from 'next/server';
import { isRequestAuthenticated } from '@/lib/auth';
import { buildGatewayHeaders, getGatewayConfig } from '@/lib/hermes';

export async function GET(req: NextRequest) {
  if (!(await isRequestAuthenticated(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const cfg = getGatewayConfig();
  if (!cfg) {
    return NextResponse.json({ error: 'Gateway not configured.' }, { status: 503 });
  }

  const rawSrc = req.nextUrl.searchParams.get('src') || '';
  if (!rawSrc) {
    return NextResponse.json({ error: 'Missing asset path.' }, { status: 400 });
  }

  let targetUrl: URL;
  try {
    const base = new URL(cfg.baseUrl);
    targetUrl = rawSrc.startsWith('http://') || rawSrc.startsWith('https://')
      ? new URL(rawSrc)
      : new URL(rawSrc.startsWith('/') ? rawSrc : `/${rawSrc}`, base);

    // SSRF lock: asset must resolve strictly to the configured Hermes gateway origin
    if (targetUrl.origin !== base.origin) {
      return NextResponse.json({ error: 'Forbidden asset origin.' }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ error: 'Invalid asset URL.' }, { status: 400 });
  }

  try {
    const res = await fetch(targetUrl.toString(), {
      headers: buildGatewayHeaders(cfg.apiKey, { Accept: 'image/*' }),
      cache: 'no-store',
    });

    if (!res.ok) {
      return NextResponse.json({ error: 'Asset not found.' }, { status: res.status });
    }

    const contentType = res.headers.get('content-type') || 'application/octet-stream';
    if (!contentType.startsWith('image/')) {
      return NextResponse.json({ error: 'Unsupported asset content type.' }, { status: 415 });
    }

    const buf = await res.arrayBuffer();
    return new NextResponse(buf, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'private, max-age=300',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Could not load asset.' }, { status: 502 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import {
  attachSessionCookie,
  claimInitialPassword,
  getAuthMode,
  signSessionToken,
  verifyLoginPassword,
  verifySameOriginCsrf,
} from '@/lib/auth';

export async function POST(req: NextRequest) {
  if (!verifySameOriginCsrf(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  let body: { password?: unknown; action?: unknown } = {};
  try {
    body = (await req.json()) as { password?: unknown; action?: unknown };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const password = typeof body.password === 'string' ? body.password : '';
  if (!password) {
    return NextResponse.json({ error: 'Password is required.' }, { status: 400 });
  }

  const mode = getAuthMode();
  if (mode === 'unclaimed') {
    const claimed = claimInitialPassword(password);
    if (!claimed.ok) {
      return NextResponse.json({ error: claimed.error || 'Could not claim password.' }, { status: 400 });
    }
    const token = signSessionToken('claimed');
    const res = NextResponse.json({ authenticated: true, mode: 'claimed' });
    attachSessionCookie(req, res, token);
    return res;
  }

  if (!verifyLoginPassword(password)) {
    return NextResponse.json({ error: 'Incorrect password.' }, { status: 401 });
  }

  const token = signSessionToken(mode);
  const res = NextResponse.json({ authenticated: true, mode });
  attachSessionCookie(req, res, token);
  return res;
}

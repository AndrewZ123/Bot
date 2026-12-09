import { NextRequest, NextResponse } from 'next/server';
import { clearSessionCookie, verifySameOriginCsrf } from '@/lib/auth';

export async function POST(req: NextRequest) {
  if (!verifySameOriginCsrf(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }
  const res = NextResponse.json({ authenticated: false });
  clearSessionCookie(req, res);
  return res;
}

import { NextRequest, NextResponse } from 'next/server';
import { getAuthMode, isRequestAuthenticated } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const mode = getAuthMode();
  const authenticated = await isRequestAuthenticated(req);
  return NextResponse.json(
    { authenticated, mode },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

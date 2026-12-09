import { NextRequest, NextResponse } from 'next/server';
import { isRequestAuthenticated } from '@/lib/auth';
import { fetchGatewayBootstrap } from '@/lib/hermes';

export async function GET(req: NextRequest) {
  if (!(await isRequestAuthenticated(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const data = await fetchGatewayBootstrap();
  return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
}

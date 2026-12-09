import { NextRequest, NextResponse } from 'next/server';
import { isRequestAuthenticated } from '@/lib/auth';
import { fetchBotState, isSafeSegment } from '@/lib/hermes';

export async function GET(req: NextRequest) {
  if (!(await isRequestAuthenticated(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const botId = req.nextUrl.searchParams.get('botId') || 'default';
  if (!isSafeSegment(botId)) {
    return NextResponse.json({ error: 'Invalid bot identifier.' }, { status: 400 });
  }

  const state = await fetchBotState(botId);
  return NextResponse.json(state, { headers: { 'Cache-Control': 'no-store' } });
}

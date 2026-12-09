import { NextRequest, NextResponse } from 'next/server';
import { isRequestAuthenticated } from '@/lib/auth';
import { fetchSessionMessages, isSafeSegment } from '@/lib/hermes';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  if (!(await isRequestAuthenticated(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { sessionId } = await context.params;
  const botId = req.nextUrl.searchParams.get('botId') || 'default';

  if (!isSafeSegment(sessionId) || !isSafeSegment(botId)) {
    return NextResponse.json({ error: 'Invalid identifier.' }, { status: 400 });
  }

  const messages = await fetchSessionMessages(botId, sessionId);
  return NextResponse.json({ messages }, { headers: { 'Cache-Control': 'no-store' } });
}

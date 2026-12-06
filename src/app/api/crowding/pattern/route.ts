import { getHourlyPattern } from '@/lib/crowding-server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const lineId = new URL(request.url).searchParams.get('lineId');
  if (!lineId || lineId.length > 64) return Response.json({ error: 'lineId required' }, { status: 400 });
  const pattern = await getHourlyPattern(lineId);
  return Response.json(pattern, { headers: { 'Cache-Control': 'public, max-age=600' } });
}

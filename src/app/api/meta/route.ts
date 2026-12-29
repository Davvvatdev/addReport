import { prisma } from '@/lib/prisma';
import metroCoordsData from '@/data/metro-coords.json';
import type { Meta, Mode } from '@/lib/types';

const METRO_COORDS = metroCoordsData as unknown as Record<string, [number, number]>;

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

const lineOrder = (l: { id: string; mode: string }) => {
  const modeRank = l.mode === 'metro' ? 0 : l.mode === 'brt' ? 1 : 2;
  const num = Number(l.id.replace(/\D/g, '')) || 999;
  return modeRank * 1000 + num;
};

export async function GET() {
  const [categories, lines, stations] = await Promise.all([
    prisma.category.findMany({
      orderBy: { sortOrder: 'asc' },
      include: { subcategories: { orderBy: { sortOrder: 'asc' } } },
    }),
    prisma.line.findMany(),
    prisma.station.findMany({ orderBy: { sortOrder: 'asc' } }),
  ]);

  const sortedLines = [...lines].sort((a, b) => lineOrder(a) - lineOrder(b));

  const meta: Meta = {
    categories: categories.map((c) => ({
      id: c.id,
      titleFa: c.titleFa,
      subcategories: c.subcategories.map((s) => ({
        id: s.id,
        categoryId: s.categoryId,
        titleFa: s.titleFa,
        allowsPhoto: s.allowsPhoto,
        isSensitive: s.isSensitive,
        isOther: s.isOther,
        modes: s.modes.split(',').filter(Boolean) as Mode[],
      })),
    })),
    lines: sortedLines.map((l) => ({ id: l.id, name: l.name, mode: l.mode as Mode, color: l.color })),
    stations: stations.map((s) => {
      let lineIds: string[] = [];
      let lineOrders: Record<string, number> = {};
      try {
        lineIds = JSON.parse(s.lines);
        lineOrders = JSON.parse(s.lineOrders);
      } catch {}
      const verified = METRO_COORDS[s.id];
      return {
        id: s.id,
        name: s.name,
        lineIds,
        lineOrders,
        lat: verified ? verified[0] : s.lat,
        lng: verified ? verified[1] : s.lng,
        isInterchange: s.isInterchange,
      };
    }),
  };

  return Response.json(meta);
}

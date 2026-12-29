import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isAdminAuthenticated } from '@/lib/adminAuth';

function computeSus(raw: string): { scores: number[]; total: number | null } {
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr) || arr.length !== 10) return { scores: [], total: null };
    const nums = arr.map((x) => Number(x));
    if (nums.some((n) => !Number.isFinite(n) || n < 1 || n > 5)) return { scores: [], total: null };
    const sum = nums.reduce((acc, s, i) => acc + (i % 2 === 0 ? s - 1 : 5 - s), 0);
    return { scores: nums, total: sum * 2.5 };
  } catch {
    return { scores: [], total: null };
  }
}

export async function GET(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const format = searchParams.get('format') || 'json';

  const rows = await prisma.feedback.findMany({ orderBy: { createdAt: 'desc' } });
  const mapped = rows.map((r) => {
    const { scores, total } = computeSus(r.susScores);
    return {
      id: r.id,
      createdAt: r.createdAt.toISOString(),
      susScore: total,
      scores,
      freeComment: r.freeComment ?? '',
      isSynthetic: r.isSynthetic,
    };
  });

  if (format === 'csv') {
    const header = ['id', 'createdAt', 'susScore', 'q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8', 'q9', 'q10', 'freeComment', 'isSynthetic'];
    const lines = [header.join(',')];
    for (const m of mapped) {
      const vals = [
        m.id,
        m.createdAt,
        m.susScore ?? '',
        ...Array.from({ length: 10 }, (_, i) => m.scores[i] ?? ''),
        m.freeComment,
        m.isSynthetic ? 'true' : 'false',
      ];
      lines.push(
        vals
          .map((v) => {
            const s = String(v).replace(/"/g, '""');
            return s.includes(',') || s.includes('\n') ? `"${s}"` : s;
          })
          .join(','),
      );
    }
    return new NextResponse(lines.join('\n'), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="sus_feedback.csv"',
      },
    });
  }

  return NextResponse.json(mapped);
}

export async function POST(req: Request) {
  try {
    const data = await req.json();
    
    if (!data.susScores || !data.reporterToken) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const feedback = await prisma.feedback.create({
      data: {
        susScores: data.susScores,
        freeComment: data.freeComment || null,
        reporterToken: data.reporterToken,
      },
    });

    return NextResponse.json({ success: true, feedback });
  } catch (error) {
    console.error('Feedback submission error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}


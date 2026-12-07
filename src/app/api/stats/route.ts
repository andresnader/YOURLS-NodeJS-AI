import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/session';

// GET — Dashboard stats summary. Un ADMIN ve el global; cualquier otro, solo
// lo suyo (misma regla que get_overview del MCP).
export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const isAdmin = session.role === 'ADMIN';
    const where = isAdmin ? {} : { userId: session.id };
    const logScope = isAdmin ? {} : { urlRel: { userId: session.id } };

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const [totalLinks, totalClicksResult, linksToday, clicksToday, topLinks] = await Promise.all([
      prisma.url.count({ where }),
      prisma.url.aggregate({ _sum: { clicks: true }, where }),
      prisma.url.count({ where: { ...where, createdAt: { gte: todayStart } } }),
      prisma.log.count({ where: { clickedAt: { gte: todayStart }, ...logScope } }),
      prisma.url.findMany({
        where,
        orderBy: { clicks: 'desc' },
        take: 5,
        select: { keyword: true, url: true, title: true, clicks: true },
      }),
    ]);

    return NextResponse.json({
      totalLinks,
      totalClicks: totalClicksResult._sum.clicks || 0,
      linksToday,
      clicksToday,
      topLinks,
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

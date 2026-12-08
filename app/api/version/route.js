import { NextResponse } from 'next/server';
import pkg from '@/package.json';

export const dynamic = 'force-dynamic';

export async function GET() {
  const version = pkg?.version || '2.0.0';
  return NextResponse.json(
    {
      success: true,
      version,
      tagName: `v${version}`,
      mode: 'pwa',
    },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
      },
    }
  );
}

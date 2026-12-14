import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
export async function GET() {
  try {
    const response = await fetch('https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE', { next: { revalidate: 3600 }, signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('TLE unavailable');
    const lines = (await response.text()).split(/\r?\n/);
    const line1 = lines.find(l => l.startsWith('1 25544'));
    const line2 = lines.find(l => l.startsWith('2 25544'));
    if (!line1 || !line2) throw new Error('Invalid TLE');
    return NextResponse.json({line1,line2});
  } catch { return NextResponse.json({error:'Kunde inte hämta ISS banelement.'},{status:503}); }
}

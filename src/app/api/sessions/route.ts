import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const supabaseUrl = 'https://pabcxefevypgvpomjlor.supabase.co';
    const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBhYmN4ZWZldnlwZ3Zwb21qbG9yIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NjA2NzkwMiwiZXhwIjoyMDkxNjQzOTAyfQ.30MxmheQ_h1klc0W4Rq_g9Dh4lAFwQuI3ZPQTjAbt1s';

    const res = await fetch(
      `${supabaseUrl}/rest/v1/sessions?select=*&order=created_at.desc&limit=50`,
      {
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
        },
      }
    );

    const data = await res.json();
    const rawData = Array.isArray(data) ? data : (data?.data && Array.isArray(data.data) ? data.data : []);

    const sessions = rawData.map((s: Record<string, unknown>) => ({
      id: s.id,
      sessionName: s.session_name,
      totalSpins: s.total_spins,
      totalBets: s.total_bets,
      totalWins: s.total_wins,
      totalLosses: s.total_losses,
      winRate: s.win_rate,
      bankroll: s.bankroll,
      totalScore: s.total_score,
      date: s.date,
      createdAt: s.created_at,
    }));

    return NextResponse.json({ success: true, sessions });
  } catch (error) {
    console.error('List sessions error:', error);
    return NextResponse.json({ success: false, error: 'List failed' });
  }
}

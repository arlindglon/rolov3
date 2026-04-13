import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('sessionId');

    if (!sessionId) {
      return NextResponse.json({ success: false, error: 'sessionId required' });
    }

    const supabaseUrl = 'https://pabcxefevypgvpomjlor.supabase.co';
    const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBhYmN4ZWZldnlwZ3Zwb21qbG9yIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NjA2NzkwMiwiZXhwIjoyMDkxNjQzOTAyfQ.30MxmheQ_h1klc0W4Rq_g9Dh4lAFwQuI3ZPQTjAbt1s';

    // Get session
    const sessionRes = await fetch(
      `${supabaseUrl}/rest/v1/sessions?id=eq.${sessionId}&select=*`,
      {
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
        },
      }
    );
    const sessionData = await sessionRes.json();
    const sessionArr = Array.isArray(sessionData) ? sessionData : (sessionData?.data && Array.isArray(sessionData.data) ? sessionData.data : []);
    if (sessionArr.length === 0) {
      return NextResponse.json({ success: false, error: 'Session not found' });
    }

    // Get spins
    const spinsRes = await fetch(
      `${supabaseUrl}/rest/v1/spins?session_id=eq.${sessionId}&select=spin_number,dozen,spin_order&order=spin_order.asc`,
      {
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
        },
      }
    );
    const spinsData = await spinsRes.json();

    // Get predictions
    const predsRes = await fetch(
      `${supabaseUrl}/rest/v1/predictions?session_id=eq.${sessionId}&select=*&order=prediction_order.asc`,
      {
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
        },
      }
    );
    const predsData = await predsRes.json();

    // Reconstruct history (spins are stored oldest-first, we need newest-first)
    const history = (spinsData || [])
      .sort((a: { spin_order: number }, b: { spin_order: number }) => b.spin_order - a.spin_order)
      .map((s: { spin_number: number }) => s.spin_number);

    // Reconstruct historyEntries
    const historyEntries = (predsData || []).map((p: Record<string, unknown>) => ({
      uniqueId: p.unique_id,
      result: p.result,
      patternCode: p.pattern_code,
      triggerNumber: p.trigger_number,
      predictedDozens: typeof p.predicted_dozens === 'string' ? JSON.parse(p.predicted_dozens) : (p.predicted_dozens || []),
      nextNumber: p.next_number,
      nextDozen: p.next_dozen,
      isCorrect: p.is_correct,
      totalNumber: p.total_number || 0,
      explanation: p.explanation || '',
      confirmedBy: p.confirmed_by || null,
      confidence: p.confidence || null,
    }));

    return NextResponse.json({
      success: true,
      session: sessionArr[0],
      history,
      historyEntries,
      bankroll: sessionArr[0].bankroll,
    });
  } catch (error) {
    console.error('Load session error:', error);
    return NextResponse.json({ success: false, error: 'Load failed' });
  }
}

import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const { history, historyEntries, bankroll, sessionName } = await request.json();

    if (!history || !Array.isArray(history) || history.length < 6) {
      return NextResponse.json({ success: false, error: 'কমপক্ষে ৬টি স্পিন দরকার' });
    }

    const supabaseUrl = 'https://pabcxefevypgvpomjlor.supabase.co';
    const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBhYmN4ZWZldnlwZ3Zwb21qbG9yIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NjA2NzkwMiwiZXhwIjoyMDkxNjQzOTAyfQ.30MxmheQ_h1klc0W4Rq_g9Dh4lAFwQuI3ZPQTjAbt1s';

    const verified = (historyEntries || []).filter((e: { isCorrect: boolean | null }) => e.isCorrect !== null);
    const totalWins = verified.filter((e: { isCorrect: boolean | null }) => e.isCorrect === true).length;
    const totalLosses = verified.length - totalWins;
    const lastScore = historyEntries.length > 0
      ? historyEntries[historyEntries.length - 1].totalNumber
      : 0;

    // Create session
    const sessionRes = await fetch(`${supabaseUrl}/rest/v1/sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': supabaseKey,
        'Authorization': `Bearer ${supabaseKey}`,
        'Prefer': 'return=representation',
      },
      body: JSON.stringify({
        session_name: sessionName || `Session ${new Date().toISOString()}`,
        total_spins: history.length,
        total_bets: verified.length,
        total_wins: totalWins,
        total_losses: totalLosses,
        win_rate: verified.length > 0 ? Math.round((totalWins / verified.length) * 100) : 0,
        bankroll: bankroll || 1000,
        total_score: lastScore,
      }),
    });

    const sessionData = await sessionRes.json();
    const session = Array.isArray(sessionData) ? sessionData[0] : (sessionData?.data && Array.isArray(sessionData.data) ? sessionData.data[0] : sessionData);

    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Session create failed' });
    }

    const sessionId = session.id;

    // Insert spins
    const spinRows = history.slice().reverse().map((num: number, idx: number) => ({
      session_id: sessionId,
      spin_number: num,
      dozen: num === 0 ? 0 : num <= 12 ? 1 : num <= 24 ? 2 : 3,
      spin_order: idx,
    }));

    if (spinRows.length > 0) {
      await fetch(`${supabaseUrl}/rest/v1/spins`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Prefer': 'return=minimal',
        },
        body: JSON.stringify(spinRows),
      });
    }

    // Insert predictions
    const predRows = historyEntries.map((e: Record<string, unknown>, idx: number) => ({
      session_id: sessionId,
      unique_id: e.uniqueId,
      result: e.result || '',
      pattern_code: e.patternCode || '',
      trigger_number: e.triggerNumber || 0,
      predicted_dozens: JSON.stringify(e.predictedDozens || []),
      next_number: e.nextNumber,
      next_dozen: e.nextDozen,
      is_correct: e.isCorrect,
      total_number: e.totalNumber || 0,
      explanation: e.explanation || '',
      confirmed_by: e.confirmedBy || null,
      confidence: e.confidence || null,
      prediction_order: idx,
    }));

    if (predRows.length > 0) {
      await fetch(`${supabaseUrl}/rest/v1/predictions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Prefer': 'return=minimal',
        },
        body: JSON.stringify(predRows),
      });
    }

    return NextResponse.json({ success: true, sessionId });
  } catch (error) {
    console.error('Save session error:', error);
    return NextResponse.json({ success: false, error: 'Save failed' });
  }
}

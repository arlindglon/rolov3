import { NextResponse } from 'next/server';

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('sessionId');

    if (!sessionId) {
      return NextResponse.json({ success: false, error: 'sessionId required' });
    }

    const supabaseUrl = 'https://pabcxefevypgvpomjlor.supabase.co';
    const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBhYmN4ZWZldnlwZ3Zwb21qbG9yIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NjA2NzkwMiwiZXhwIjoyMDkxNjQzOTAyfQ.30MxmheQ_h1klc0W4Rq_g9Dh4lAFwQuI3ZPQTjAbt1s';

    // Delete spins first (cascade should handle this, but explicit is safer)
    await fetch(`${supabaseUrl}/rest/v1/spins?session_id=eq.${sessionId}`, {
      method: 'DELETE',
      headers: {
        'apikey': supabaseKey,
        'Authorization': `Bearer ${supabaseKey}`,
      },
    });

    // Delete predictions
    await fetch(`${supabaseUrl}/rest/v1/predictions?session_id=eq.${sessionId}`, {
      method: 'DELETE',
      headers: {
        'apikey': supabaseKey,
        'Authorization': `Bearer ${supabaseKey}`,
      },
    });

    // Delete session
    const res = await fetch(`${supabaseUrl}/rest/v1/sessions?id=eq.${sessionId}`, {
      method: 'DELETE',
      headers: {
        'apikey': supabaseKey,
        'Authorization': `Bearer ${supabaseKey}`,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete session error:', error);
    return NextResponse.json({ success: false, error: 'Delete failed' });
  }
}

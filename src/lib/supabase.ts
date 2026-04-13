import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://pabcxefevypgvpomjlor.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBhYmN4ZWZldnlwZ3Zwb21qbG9yIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NjA2NzkwMiwiZXhwIjoyMDkxNjQzOTAyfQ.30MxmheQ_h1klc0W4Rq_g9Dh4lAFwQuI3ZPQTjAbt1s';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// ============================================
// TABLE SCHEMAS (create in Supabase SQL Editor)
// ============================================
//
// CREATE TABLE sessions (
//   id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
//   created_at TIMESTAMPTZ DEFAULT NOW(),
//   date DATE DEFAULT CURRENT_DATE,
//   total_spins INTEGER DEFAULT 0,
//   total_bets INTEGER DEFAULT 0,
//   total_wins INTEGER DEFAULT 0,
//   total_losses INTEGER DEFAULT 0,
//   win_rate DECIMAL(5,2) DEFAULT 0,
//   bankroll INTEGER DEFAULT 1000,
//   total_score INTEGER DEFAULT 0,
//   session_name TEXT DEFAULT ''
// );
//
// CREATE TABLE spins (
//   id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
//   session_id UUID REFERENCES sessions(id) ON DELETE CASCADE,
//   spin_number INTEGER NOT NULL,
//   dozen INTEGER NOT NULL,
//   spin_order INTEGER NOT NULL,
//   created_at TIMESTAMPTZ DEFAULT NOW()
// );
//
// CREATE TABLE predictions (
//   id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
//   session_id UUID REFERENCES sessions(id) ON DELETE CASCADE,
//   unique_id INTEGER NOT NULL,
//   result TEXT NOT NULL,
//   pattern_code TEXT NOT NULL,
//   trigger_number INTEGER NOT NULL,
//   predicted_dozens TEXT NOT NULL,
//   next_number INTEGER,
//   next_dozen INTEGER,
//   is_correct BOOLEAN,
//   total_number INTEGER DEFAULT 0,
//   explanation TEXT DEFAULT '',
//   confirmed_by TEXT DEFAULT NULL,
//   confidence INTEGER DEFAULT NULL,
//   prediction_order INTEGER NOT NULL,
//   created_at TIMESTAMPTZ DEFAULT NOW()
// );
//
// ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
// ALTER TABLE spins ENABLE ROW LEVEL SECURITY;
// ALTER TABLE predictions ENABLE ROW LEVEL SECURITY;
//
// CREATE POLICY "Allow all for anon" ON sessions FOR ALL USING (true) WITH CHECK (true);
// CREATE POLICY "Allow all for anon" ON spins FOR ALL USING (true) WITH CHECK (true);
// CREATE POLICY "Allow all for anon" ON predictions FOR ALL USING (true) WITH CHECK (true);

const fs = require('fs');
const path = require('path');

const envPath = path.resolve(__dirname, '../.env.local');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const idx = trimmed.indexOf('=');
      if (idx !== -1) {
        const key = trimmed.substring(0, idx).trim();
        const value = trimmed.substring(idx + 1).trim();
        if (value) process.env[key] = value;
      }
    }
  }
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const projectRefMatch = supabaseUrl ? supabaseUrl.match(/https?:\/\/([^.]+)\.supabase/) : null;
const projectRef = projectRefMatch ? projectRefMatch[1] : null;

const sql = `
CREATE TABLE IF NOT EXISTS milestone_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  milestone_id UUID NOT NULL REFERENCES milestones(id) ON DELETE CASCADE,
  deal_type TEXT NOT NULL CHECK (deal_type IN ('campaign_application', 'influencer_enquiry')),
  deal_id UUID NOT NULL,
  file_url TEXT NOT NULL,
  file_name TEXT,
  file_size BIGINT,
  uploaded_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_milestone_attachments_milestone_id ON milestone_attachments(milestone_id);
CREATE INDEX IF NOT EXISTS idx_milestone_attachments_deal ON milestone_attachments(deal_type, deal_id);
CREATE INDEX IF NOT EXISTS idx_milestone_attachments_uploaded_by ON milestone_attachments(uploaded_by);

ALTER TABLE milestone_attachments ENABLE ROW LEVEL SECURITY;

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'milestone_attachments' AND policyname = 'Brand and Managers can insert milestone attachments'
  ) THEN
    CREATE POLICY "Brand and Managers can insert milestone attachments" ON milestone_attachments
      FOR INSERT WITH CHECK (
        auth.uid() = uploaded_by
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'milestone_attachments' AND policyname = 'Talent, Brand, and Managers can view milestone attachments'
  ) THEN
    CREATE POLICY "Talent, Brand, and Managers can view milestone attachments" ON milestone_attachments
      FOR SELECT USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'milestone_attachments' AND policyname = 'Creator or Managers can delete milestone attachments'
  ) THEN
    CREATE POLICY "Creator or Managers can delete milestone attachments" ON milestone_attachments
      FOR DELETE USING (auth.uid() = uploaded_by);
  END IF;
END $$;
`;

async function run() {
  if (serviceKey && serviceKey.startsWith('sbp_') && projectRef) {
    const mgmtRes = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${serviceKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ query: sql })
    });

    if (mgmtRes.ok) {
      console.log("Successfully created milestone_attachments table and policies!");
    } else {
      console.log("Management API error:", mgmtRes.status, await mgmtRes.text());
    }
  } else {
    console.log("Using direct SQL setup or RPC helper.");
  }
}

run().catch(console.error);

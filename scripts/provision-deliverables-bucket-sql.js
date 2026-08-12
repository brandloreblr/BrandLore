const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// Parse .env.local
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
const token = process.env.SUPABASE_ACCESS_TOKEN;
const projectRefMatch = supabaseUrl ? supabaseUrl.match(/https?:\/\/([^.]+)\.supabase/) : null;
const projectRef = projectRefMatch ? projectRefMatch[1] : null;

async function provisionBucketSQL() {
  const sql = `
    INSERT INTO storage.buckets (id, name, public) 
    VALUES ('deliverables', 'deliverables', false) 
    ON CONFLICT (id) DO UPDATE SET public = false;

    -- Ensure storage RLS policies exist
    DO $$ 
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Deal participants can upload deliverables storage objects'
      ) THEN
        CREATE POLICY "Deal participants can upload deliverables storage objects" ON storage.objects
          FOR INSERT WITH CHECK (
            bucket_id = 'deliverables'
            AND auth.role() = 'authenticated'
            AND (
              EXISTS (
                SELECT 1 FROM campaign_applications ca
                WHERE ca.id::text = (storage.foldername(name))[1]
                  AND ca.freelancer_id = auth.uid()
              )
              OR EXISTS (
                SELECT 1 FROM campaign_applications ca
                JOIN campaigns c ON ca.campaign_id = c.id
                WHERE ca.id::text = (storage.foldername(name))[1]
                  AND c.brand_id = auth.uid()
              )
              OR EXISTS (
                SELECT 1 FROM influencer_enquiries ie
                JOIN influencer_profiles ip ON ie.influencer_id = ip.id
                WHERE ie.id::text = (storage.foldername(name))[1]
                  AND ip.user_id = auth.uid()
              )
              OR EXISTS (
                SELECT 1 FROM influencer_enquiries ie
                WHERE ie.id::text = (storage.foldername(name))[1]
                  AND ie.brand_id = auth.uid()
              )
              OR EXISTS (
                SELECT 1 FROM deliverables d
                WHERE d.id::text = (storage.foldername(name))[1]
                  AND d.submitted_by = auth.uid()
              )
            )
          );
      END IF;

      IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Talent, Brand, and Managers can view deliverable storage object'
      ) THEN
        CREATE POLICY "Talent, Brand, and Managers can view deliverable storage object" ON storage.objects
          FOR SELECT USING (
            bucket_id = 'deliverables'
            AND auth.role() = 'authenticated'
            AND (
              EXISTS (
                SELECT 1 FROM campaign_applications ca
                WHERE ca.id::text = (storage.foldername(name))[1]
                  AND ca.freelancer_id = auth.uid()
              )
              OR EXISTS (
                SELECT 1 FROM campaign_applications ca
                JOIN campaigns c ON ca.campaign_id = c.id
                WHERE ca.id::text = (storage.foldername(name))[1]
                  AND c.brand_id = auth.uid()
              )
              OR EXISTS (
                SELECT 1 FROM influencer_enquiries ie
                JOIN influencer_profiles ip ON ie.influencer_id = ip.id
                WHERE ie.id::text = (storage.foldername(name))[1]
                  AND ip.user_id = auth.uid()
              )
              OR EXISTS (
                SELECT 1 FROM influencer_enquiries ie
                WHERE ie.id::text = (storage.foldername(name))[1]
                  AND ie.brand_id = auth.uid()
              )
              OR EXISTS (
                SELECT 1 FROM deliverables d
                WHERE d.id::text = (storage.foldername(name))[1]
                  AND d.submitted_by = auth.uid()
              )
              OR EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'manager')
              OR EXISTS (SELECT 1 FROM managers m WHERE m.user_id = auth.uid())
              OR EXISTS (
                SELECT 1 FROM freelancer_managers fm
                JOIN managers m ON fm.manager_id = m.id
                WHERE m.user_id = auth.uid()
              )
              OR EXISTS (
                SELECT 1 FROM influencer_managers im
                WHERE im.manager_id = auth.uid()
              )
            )
          );
      END IF;
    END $$;
  `;

  console.log("Provisioning 'deliverables' bucket & RLS policies via Management API...");
  const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${sbpToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ query: sql })
  });

  if (res.ok) {
    console.log("SUCCESS: 'deliverables' bucket and storage RLS policies provisioned on live DB!");
  } else {
    console.error("Management API Error:", res.status, await res.text());
  }

  // Confirm via storage client
  const supabase = createClient(supabaseUrl, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const { data: bData, error: bErr } = await supabase.storage.getBucket('deliverables');
  if (!bErr && bData) {
    console.log("CONFIRMED LIVE BUCKET:", bData);
  } else {
    console.log("getBucket check result:", bErr?.message || "Not found via anon key");
  }
}

provisionBucketSQL().catch(console.error);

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
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!serviceKey || !serviceKey.startsWith('eyJ')) {
  console.log("Service role JWT key not provided in SUPABASE_SERVICE_ROLE_KEY (must start with eyJ...).");
  console.log("Please paste the service_role key from Supabase Dashboard -> Settings -> API into .env.local as SUPABASE_SERVICE_ROLE_KEY.");
} else {
  const supabase = createClient(supabaseUrl, serviceKey);
  
  async function run() {
    console.log("Creating 'deliverables' bucket with service_role key...");
    const { data, error } = await supabase.storage.createBucket('deliverables', { public: false });
    if (error) {
      console.log("createBucket result:", error.message);
    } else {
      console.log("createBucket success:", data);
    }

    const { data: bData, error: bErr } = await supabase.storage.getBucket('deliverables');
    if (!bErr && bData) {
      console.log("CONFIRMED LIVE BUCKET:", bData);
    } else {
      console.log("getBucket result:", bErr?.message);
    }
  }

  run().catch(console.error);
}

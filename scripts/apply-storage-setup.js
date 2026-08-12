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
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

async function setupStorage() {
  console.log("Connecting to Supabase at:", supabaseUrl);
  const supabase = createClient(supabaseUrl, anonKey);

  // 1. Check/create bucket via storage API if anon/auth allows or check if already created
  const { data: bData, error: bErr } = await supabase.storage.getBucket('deliverables');
  
  if (bErr && bErr.message.includes('not found')) {
    console.log("Bucket 'deliverables' not found via getBucket(). Creating via storage API...");
    const { data: newBucket, error: createErr } = await supabase.storage.createBucket('deliverables', {
      public: false
    });
    if (createErr) {
      console.log("createBucket error:", createErr.message);
    } else {
      console.log("Bucket created successfully:", newBucket);
    }
  } else if (!bErr && bData) {
    console.log("Bucket 'deliverables' already exists in live project:", bData);
  } else {
    console.log("getBucket result:", bErr?.message);
  }
}

setupStorage().catch(console.error);

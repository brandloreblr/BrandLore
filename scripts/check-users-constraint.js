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

async function checkConstraint() {
  const sqlQuery = `
    SELECT conname, pg_get_constraintdef(oid) as def
    FROM pg_constraint
    WHERE conrelid = 'public.users'::regclass AND contype = 'c';
  `;

  const mgmtRes = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${serviceKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ query: sqlQuery })
  });

  if (mgmtRes.ok) {
    const data = await mgmtRes.json();
    console.log("USERS TABLE CHECK CONSTRAINTS:", JSON.stringify(data, null, 2));
  } else {
    console.error("Query failed:", mgmtRes.status, await mgmtRes.text());
  }
}

checkConstraint().catch(console.error);

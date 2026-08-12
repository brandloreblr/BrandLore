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
        if (value) {
          process.env[key] = value;
        }
      }
    }
  }
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const projectRefMatch = supabaseUrl ? supabaseUrl.match(/https?:\/\/([^.]+)\.supabase/) : null;
const projectRef = projectRefMatch ? projectRefMatch[1] : null;

async function fetchPolicies() {
  let policies = null;

  // 1. Try Supabase Management API SQL endpoint
  if (projectRef && serviceKey) {
    try {
      const sqlQuery = `
        SELECT schemaname, tablename, policyname, permissive, roles::text, cmd, qual, with_check
        FROM pg_policies
        WHERE tablename IN ('objects', 'deliverable_files', 'milestones')
        ORDER BY tablename, policyname;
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
        policies = await mgmtRes.json();
      }
    } catch (e) {
      // fallback
    }
  }

  // 2. Try RPC get_rls_policies
  if (!policies) {
    try {
      const client = createClient(supabaseUrl, serviceKey);
      const { data } = await client.rpc('get_rls_policies');
      if (data) policies = data;
    } catch (e) {
      // fallback
    }
  }

  if (!policies || !Array.isArray(policies)) {
    console.error("Could not fetch policies dynamically.");
    return;
  }

  const tables = ['deliverable_files', 'milestones', 'objects'];
  
  for (const t of tables) {
    console.log(`\n==================================================`);
    console.log(`TABLE: ${t}`);
    console.log(`==================================================`);
    const tablePolicies = policies.filter(p => p.tablename === t);
    if (tablePolicies.length === 0) {
      console.log(`(No policies found for ${t})`);
    } else {
      for (const p of tablePolicies) {
        console.log(`\n--- Policy: ${p.policyname} ---`);
        console.log(`Schema:     ${p.schemaname}`);
        console.log(`Table:      ${p.tablename}`);
        console.log(`Command:    ${p.cmd}`);
        console.log(`Roles:      ${typeof p.roles === 'string' ? p.roles : JSON.stringify(p.roles)}`);
        console.log(`Permissive: ${p.permissive}`);
        console.log(`USING:`);
        console.log(p.qual || '(none)');
        console.log(`WITH CHECK:`);
        console.log(p.with_check || '(none)');
      }
    }
  }
}

fetchPolicies().catch(err => {
  console.error("Execution error:", err);
  process.exit(1);
});

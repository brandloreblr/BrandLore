const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
  console.log("Querying users table...");
  const { data: users, error } = await supabase.from('users').select('*');
  if (error) {
    console.error("Error:", error.message);
  } else {
    console.log("Users in database:", users);
  }
}

run().catch(console.error);

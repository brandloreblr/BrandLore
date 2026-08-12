const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
  const email = 'manager@brandlore.com';
  const password = 'Password123!';

  console.log("Logging in as manager...");
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (authError) {
    throw authError;
  }

  console.log("Logged in successfully! User ID:", authData.user.id);

  console.log("Attempting direct insert into managers table...");
  const { data: insertData, error: insertError } = await supabase
    .from('managers')
    .insert({
      user_id: authData.user.id,
      full_name: 'Dashboard Manager'
    });

  if (insertError) {
    console.error("Insert error:", insertError.message);
  } else {
    console.log("Insert success:", insertData);
  }

  console.log("Querying managers table again...");
  const { data: managers, error: mgrError } = await supabase
    .from('managers')
    .select('*');

  if (mgrError) {
    console.error("Error querying managers:", mgrError.message);
  } else {
    console.log("Managers in database:", managers);
  }
}

run().catch(console.error);

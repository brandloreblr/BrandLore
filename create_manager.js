const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
  const email = 'manager@brandlore.com';
  const password = 'Password123!';

  console.log(`Checking if manager account ${email} already exists...`);
  // Attempt to sign in to check if it exists
  const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (!signInError) {
    console.log("Manager account already exists. User ID:", signInData.user.id);
    return;
  }

  console.log("Manager account does not exist or password mismatch. Creating it...");
  const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: 'Dashboard Manager',
        role: 'manager'
      }
    }
  });

  if (signUpError) {
    console.error("Failed to create manager account:", signUpError);
  } else {
    console.log("Successfully created manager account! User ID:", signUpData.user.id);
  }
}

run().catch(console.error);

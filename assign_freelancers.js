const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
  const managerUserId = 'ba6c7d1c-b68e-4454-b56c-83e8aad1ea6d';

  // 1. Get the manager record ID
  const { data: managers, error: mgrError } = await supabase
    .from('managers')
    .select('*');

  console.log("Managers in database:", managers);
  if (mgrError || !managers || managers.length === 0) {
    throw new Error("Could not find manager records: " + (mgrError?.message || ""));
  }

  const manager = managers.find(m => m.user_id === managerUserId || m.id === managerUserId);
  if (!manager) {
    throw new Error(`Could not find manager for user ${managerUserId} in records: ` + JSON.stringify(managers));
  }

  const managerId = manager.id;
  console.log("Manager ID in database:", managerId);

  // 2. Fetch all users to find freelancers and influencers
  const { data: users, error: usersError } = await supabase
    .from('users')
    .select('id, role');

  if (usersError) {
    throw usersError;
  }

  const freelancers = users.filter(u => u.role === 'freelancer');
  const influencers = users.filter(u => u.role === 'influencer');

  console.log(`Found ${freelancers.length} freelancers and ${influencers.length} influencers.`);

  // 3. Assign freelancers
  for (const f of freelancers) {
    console.log(`Assigning freelancer ${f.id} to manager ${managerId}...`);
    const { error } = await supabase
      .from('freelancer_managers')
      .upsert({
        manager_id: managerId,
        freelancer_id: f.id
      }, { onConflict: 'manager_id, freelancer_id' });
    if (error) console.error("Error assigning freelancer:", error.message);
  }

  // 4. Assign influencers
  for (const inf of influencers) {
    console.log(`Assigning influencer ${inf.id} to manager ${managerId}...`);
    const { error } = await supabase
      .from('influencer_managers')
      .upsert({
        manager_id: managerId,
        influencer_id: inf.id
      }, { onConflict: 'manager_id, influencer_id' });
    if (error) console.error("Error assigning influencer:", error.message);
  }

  console.log("Assignments complete.");
}

run().catch(console.error);

const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
const Ably = require('ably');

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
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const ablyKey = process.env.ABLY_API_KEY;

const supabase = createClient(supabaseUrl, serviceKey);

async function testAblyCapabilities() {
  console.log("==================================================");
  console.log("TESTING ABLY TOKEN CAPABILITIES & QUEUE ACCESS");
  console.log("==================================================\n");

  const managerIdTarget = "4442363a-51f9-42e7-93a2-26689bc4b7ba";

  // Target manager details from DB
  const targetManager = {
    id: managerIdTarget,
    user_id: "4442363a-51f9-42e7-93a2-26689bc4b7ba",
    full_name: "Manager"
  };

  console.log(`Target Manager: ${targetManager.full_name} (manager_id: ${targetManager.id}, user_id: ${targetManager.user_id})`);

  // Build capabilities dynamically as the auth API route does
  const rest = new Ably.Rest(ablyKey);

  const targetCapability = {
    [`manager:${targetManager.id}:queue:*`]: ["publish", "subscribe", "presence", "history"],
    "deal:*": ["subscribe"]
  };

  const targetTokenRequest = await rest.auth.createTokenRequest({
    clientId: targetManager.user_id,
    capability: JSON.stringify(targetCapability),
    ttl: 300000
  });

  console.log("\nTarget Manager Token Capabilities:");
  console.log(targetCapability);

  // Test 1: Subscribe to own queue channel manager:4442363a-51f9-42e7-93a2-26689bc4b7ba:queue:test-convo
  const targetRealtime = new Ably.Realtime({ authCallback: (params, callback) => callback(null, targetTokenRequest) });
  
  const ownQueueChannelName = `manager:${targetManager.id}:queue:test-convo`;
  const ownChannel = targetRealtime.channels.get(ownQueueChannelName);

  await new Promise((resolve) => {
    ownChannel.subscribe((msg) => {});
    ownChannel.on('attached', () => {
      console.log(`\nTEST 1 SUCCESS: Target manager subscribed to own queue '${ownQueueChannelName}' without error!`);
      resolve();
    });
    ownChannel.on('failed', (stateChange) => {
      console.error(`TEST 1 FAILED: Target manager failed to subscribe to own queue:`, stateChange.reason);
      resolve();
    });
  });

  // Test 2: Try to subscribe to a DIFFERENT manager's queue channel
  const otherManagerId = "00000000-0000-0000-0000-000000000000";
  const otherQueueChannelName = `manager:${otherManagerId}:queue:test-convo`;
  const otherChannel = targetRealtime.channels.get(otherQueueChannelName);

  await new Promise((resolve) => {
    otherChannel.subscribe((msg) => {});
    otherChannel.on('attached', () => {
      console.error(`TEST 2 FAILED: Target manager was incorrectly granted access to other manager's queue '${otherQueueChannelName}'!`);
      resolve();
    });
    otherChannel.on('failed', (stateChange) => {
      console.log(`\nTEST 2 SUCCESS: Target manager was DENIED access to other manager's queue '${otherQueueChannelName}' as expected! (${stateChange.reason?.message || "Channel denied access"})`);
      resolve();
    });
  });

  targetRealtime.close();

  console.log("\n==================================================");
  console.log("ABLY TOKEN CAPABILITY TEST COMPLETED");
  console.log("==================================================\n");
  process.exit(0);
}

testAblyCapabilities().catch(console.error);

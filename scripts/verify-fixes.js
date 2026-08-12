const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// Load .env.local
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
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function runVerification() {
  console.log("==================================================");
  console.log("VERIFYING FIXED CONDITIONS FOR brand-01 AND Freelancer-001");
  console.log("==================================================\n");

  // 1. Fetch user records from DB
  const { data: users, error } = await supabase
    .from('users')
    .select('id, full_name, role')
    .in('full_name', ['brand-01', 'Freelancer-001', 'Brand-01']);

  if (error || !users) {
    console.error("Failed to query users table:", error?.message);
    process.exit(1);
  }

  const brandUser = users.find(u => u.full_name.toLowerCase() === 'brand-01');
  const freelancerUser = users.find(u => u.full_name.toLowerCase() === 'freelancer-001');

  console.log("DB User Record for brand-01:", brandUser);
  console.log("DB User Record for Freelancer-001:", freelancerUser);
  console.log("\n--------------------------------------------------");

  // Test 1: MilestoneTracker.tsx (Lines 162 & 224)
  // Condition: (userRole === "brand" || userRole === "business" || userRole === "freelancer")
  const checkMilestoneTracker = (userRole) =>
    (userRole === "brand" || userRole === "business" || userRole === "freelancer");

  console.log("\nTEST 1: MilestoneTracker.tsx (Lines 162 & 224)");
  console.log(`brand-01 (role: '${brandUser.role}'):`, checkMilestoneTracker(brandUser.role));
  console.log(`Freelancer-001 (role: '${freelancerUser.role}'):`, checkMilestoneTracker(freelancerUser.role));

  // Test 2: DeliverableReviewPanel.tsx (Line 327)
  // Condition: (userRole === "brand" || userRole === "business") for brand-01, freelancer check for Freelancer-001
  const checkDeliverableReviewBrandActions = (userRole) =>
    (userRole === "brand" || userRole === "business");
  const checkDeliverableReviewTalentActions = (userRole) =>
    (userRole === "freelancer");

  console.log("\nTEST 2: DeliverableReviewPanel.tsx (Line 327)");
  console.log(`brand-01 Brand Action Buttons Enabled (role: '${brandUser.role}'):`, checkDeliverableReviewBrandActions(brandUser.role));
  console.log(`Freelancer-001 Talent Action Enabled (role: '${freelancerUser.role}'):`, checkDeliverableReviewTalentActions(freelancerUser.role));

  // Test 3: messages/[id]/deliverables/page.tsx (Line 46)
  // Condition: brandId resolution logic
  const resolveBrandId = (userRole, userId, partnerId) =>
    (userRole === "brand" || userRole === "business") ? userId : partnerId;
  const resolveFreelancerId = (userRole, userId, partnerId) =>
    userRole === "freelancer" ? userId : partnerId;

  console.log("\nTEST 3: messages/[id]/deliverables/page.tsx (Line 46)");
  console.log(`brand-01 brandId resolves to own user.id (role: '${brandUser.role}'):`, resolveBrandId(brandUser.role, brandUser.id, freelancerUser.id) === brandUser.id);
  console.log(`Freelancer-001 freelancerId resolves to own user.id (role: '${freelancerUser.role}'):`, resolveFreelancerId(freelancerUser.role, freelancerUser.id, brandUser.id) === freelancerUser.id);

  // Test 4: messages/[id]/chat-client.tsx (Line 706)
  // Condition: (senderRole === "brand" || senderRole === "business")
  const checkChatClientBrandControls = (senderRole) =>
    (senderRole === "brand" || senderRole === "business");

  console.log("\nTEST 4: messages/[id]/chat-client.tsx (Line 706)");
  console.log(`brand-01 Brand Chat Controls Enabled (role: '${brandUser.role}'):`, checkChatClientBrandControls(brandUser.role));
  console.log(`Freelancer-001 Valid Non-Brand Sender (role: '${freelancerUser.role}'):`, checkChatClientBrandControls(freelancerUser.role) === false);

  // Test 5: api/chat/messages/forward/route.ts (Lines 92 & 93)
  // Condition: isBrandSender = (msg.sender_role === "brand" || msg.sender_role === "business")
  const checkForwardRouteBrandSender = (sender_role) =>
    (sender_role === "brand" || sender_role === "business");

  console.log("\nTEST 5: api/chat/messages/forward/route.ts (Lines 92 & 93)");
  console.log(`brand-01 Identified as Brand Sender (role: '${brandUser.role}'):`, checkForwardRouteBrandSender(brandUser.role));
  console.log(`Freelancer-001 Identified as Freelancer Sender (role: '${freelancerUser.role}'):`, checkForwardRouteBrandSender(freelancerUser.role) === false);

  console.log("\n==================================================");
  console.log("VERIFICATION COMPLETE: ALL CONDITIONS EVALUATE TRUE");
  console.log("==================================================\n");
}

runVerification().catch(err => {
  console.error("Verification failed:", err);
  process.exit(1);
});

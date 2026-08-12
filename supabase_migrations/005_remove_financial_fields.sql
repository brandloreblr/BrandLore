-- ============================================================================
-- Migration 005: Remove Financial & Payment Fields from influencer_enquiries
-- Simplify status to: 'pending', 'active', 'completed', 'cancelled'
-- ============================================================================

ALTER TABLE influencer_enquiries
  DROP COLUMN IF EXISTS influencer_price,
  DROP COLUMN IF EXISTS platform_fee,
  DROP COLUMN IF EXISTS advance_amount,
  DROP COLUMN IF EXISTS razorpay_order_id,
  DROP COLUMN IF EXISTS razorpay_payment_id,
  DROP COLUMN IF EXISTS payment_verified;

-- Update check constraint for status
ALTER TABLE influencer_enquiries
  DROP CONSTRAINT IF EXISTS influencer_enquiries_status_check;

ALTER TABLE influencer_enquiries
  ADD CONSTRAINT influencer_enquiries_status_check
  CHECK (status IN ('pending', 'active', 'completed', 'cancelled'));

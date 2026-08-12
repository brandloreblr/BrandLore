-- ============================================================================
-- Migration 007: Remove Remaining Financial & Rate Fields from Profiles
-- Completely strips hourly_rate and listed_price from the database.
-- ============================================================================

-- 1. Remove hourly_rate from profiles table
ALTER TABLE profiles
  DROP COLUMN IF EXISTS hourly_rate;

-- 2. Drop index and listed_price from influencer_profiles table
DROP INDEX IF EXISTS idx_influencer_profiles_listed_price;

ALTER TABLE influencer_profiles
  DROP COLUMN IF EXISTS listed_price;

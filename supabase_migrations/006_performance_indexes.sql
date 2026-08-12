-- ============================================================================
-- Migration 006: Performance Indexes for GIN skills/niches & Messages Composite Indexes
-- ============================================================================

-- Immutable function to compute consistent conversation_id UUID for pairs
CREATE OR REPLACE FUNCTION public.get_conversation_id(u1 UUID, u2 UUID)
RETURNS UUID AS $$
BEGIN
  IF u1 IS NULL OR u2 IS NULL THEN
    RETURN NULL;
  END IF;
  IF u1 < u2 THEN
    RETURN md5('brandlore-convo:' || u1::text || ':' || u2::text)::uuid;
  ELSE
    RETURN md5('brandlore-convo:' || u2::text || ':' || u1::text)::uuid;
  END IF;
END;
$$ LANGUAGE plpgsql IMMUTABLE STRICT;

-- Add conversation_id generated column to messages
ALTER TABLE messages
  ADD COLUMN IF NOT EXISTS conversation_id UUID GENERATED ALWAYS AS (public.get_conversation_id(sender_id, receiver_id)) STORED;

-- 1. GIN index for skills in profiles
CREATE INDEX IF NOT EXISTS idx_profiles_skills ON profiles USING GIN (skills);

-- 2. GIN index for niches in influencer_profiles
CREATE INDEX IF NOT EXISTS idx_influencer_profiles_niches ON influencer_profiles USING GIN (niches);

-- 3. B-Tree composite index on messages(conversation_id, created_at DESC)
CREATE INDEX IF NOT EXISTS idx_messages_convo_created ON messages (conversation_id, created_at DESC);

-- 4. B-Tree composite index on messages(status, created_at DESC)
CREATE INDEX IF NOT EXISTS idx_messages_status_created ON messages (status, created_at DESC);

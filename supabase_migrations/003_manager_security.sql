-- ============================================================================
-- Migration 003: Manager Security & Messages RLS Updates
-- ============================================================================

-- 1. Create is_manager(user_id) function checking the managers table directly
CREATE OR REPLACE FUNCTION public.is_manager(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.managers WHERE user_id = p_user_id
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- 2. Ensure RLS is enabled on messages
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- 3. Drop existing select / update policies on messages for clean re-creation
DROP POLICY IF EXISTS "messages_select_own" ON messages;
DROP POLICY IF EXISTS "messages_select_manager" ON messages;
DROP POLICY IF EXISTS "managers can read all messages" ON messages;
DROP POLICY IF EXISTS "users_select_forwarded_messages" ON messages;
DROP POLICY IF EXISTS "managers_select_pending_assigned_messages" ON messages;
DROP POLICY IF EXISTS "Managers can update messages" ON messages;

-- 4. Create updated RLS policies on messages

-- Users can only SELECT messages with status = 'forwarded' where they are sender or receiver (or sender of own message)
CREATE POLICY "users_select_forwarded_messages" ON messages FOR SELECT TO authenticated
  USING (
    (auth.uid() = sender_id OR auth.uid() = receiver_id)
    AND (status = 'forwarded' OR sender_id = auth.uid())
  );

-- Users in managers table can SELECT status = 'pending' and assigned messages
CREATE POLICY "managers_select_pending_assigned_messages" ON messages FOR SELECT TO authenticated
  USING (
    public.is_manager(auth.uid())
    AND (
      sender_id = ANY(get_managed_freelancer_ids(auth.uid()))
      OR receiver_id = ANY(get_managed_freelancer_ids(auth.uid()))
      OR EXISTS (
        SELECT 1 FROM freelancer_managers fm
        JOIN managers m ON fm.manager_id = m.id
        WHERE m.user_id = auth.uid()
          AND (fm.freelancer_id = messages.sender_id OR fm.freelancer_id = messages.receiver_id)
      )
      OR EXISTS (
        SELECT 1 FROM influencer_managers im
        WHERE im.manager_id = auth.uid()
          AND (im.influencer_id = messages.sender_id OR im.influencer_id = messages.receiver_id)
      )
      OR NOT EXISTS (
        SELECT 1 FROM freelancer_managers fm WHERE fm.freelancer_id = messages.sender_id
      )
    )
  );

-- Verified managers can update messages (e.g. forward or reject)
CREATE POLICY "Managers can update messages" ON messages FOR UPDATE TO authenticated
  USING (public.is_manager(auth.uid()));

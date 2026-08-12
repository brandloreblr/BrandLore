-- ============================================================================
-- Migration 004: Postgres Trigger for Pending Messages Manager Notifications
-- ============================================================================

-- Function to handle pending message notification trigger
CREATE OR REPLACE FUNCTION public.notify_manager_queue_on_pending_message()
RETURNS TRIGGER AS $$
DECLARE
  v_convo_id TEXT;
  v_payload JSONB;
BEGIN
  IF NEW.status = 'pending' THEN
    -- Compute conversation UUID for the pair
    v_convo_id := public.get_conversation_id(NEW.sender_id, NEW.receiver_id)::text;

    v_payload := jsonb_build_object(
      'messageId', NEW.id,
      'senderId', NEW.sender_id,
      'senderRole', NEW.sender_role,
      'receiverId', NEW.receiver_id,
      'content', NEW.content,
      'roomName', v_convo_id,
      'createdAt', NEW.created_at
    );

    -- Notify realtime channel for listener services
    PERFORM pg_notify('pending_messages_channel', v_payload::text);
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger firing AFTER INSERT on messages table for status = 'pending'
DROP TRIGGER IF EXISTS trg_notify_manager_queue_on_pending ON messages;

CREATE TRIGGER trg_notify_manager_queue_on_pending
  AFTER INSERT ON messages
  FOR EACH ROW
  WHEN (NEW.status = 'pending')
  EXECUTE FUNCTION public.notify_manager_queue_on_pending_message();

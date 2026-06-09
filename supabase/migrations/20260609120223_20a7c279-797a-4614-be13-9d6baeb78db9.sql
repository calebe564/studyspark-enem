-- Drop existing lesson-related broadcast policies to avoid duplicates
DROP POLICY IF EXISTS "authenticated own-topic broadcast" ON realtime.messages;

-- Enable RLS on realtime.messages (idempotent)
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;

-- Comprehensive policy: users can only subscribe to their own channels
CREATE POLICY "authenticated own-topic broadcast" ON realtime.messages
  FOR SELECT
  TO authenticated
  USING (
    -- user's own notification channel
    realtime.topic() = 'notifications:' || auth.uid()::text
    -- user's own subscription channel(s)
    OR realtime.topic() LIKE 'subscription:' || auth.uid()::text || ':%'
    -- lesson channels the user is allowed to access (extract UUID after 'lesson-')
    OR (
      realtime.topic() LIKE 'lesson-%'
      AND public.can_access_lesson(
        auth.uid(),
        substring(realtime.topic() from 8)::uuid
      )
    )
  );

-- Revoke broad access from anon
REVOKE ALL ON realtime.messages FROM anon;
REVOKE ALL ON realtime.messages FROM PUBLIC;

-- Ensure authenticated can still select (required for the policy to work)
GRANT SELECT ON realtime.messages TO authenticated;
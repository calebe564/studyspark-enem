
-- realtime.messages RLS:
--   - Postgres changes channels are governed by the source table's RLS (unaffected).
--   - Broadcast/presence is default-deny because RLS is enabled with no permissive policy.
--   - This policy adds a narrow allow for authenticated users on user-scoped topics,
--     so future broadcast/presence use works safely.
CREATE POLICY "authenticated own-topic broadcast"
  ON realtime.messages
  FOR SELECT
  TO authenticated
  USING (
    realtime.topic() = 'notifications:' || auth.uid()::text
    OR realtime.topic() LIKE 'subscription:' || auth.uid()::text || ':%'
  );

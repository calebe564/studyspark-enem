-- Index for performance on common filters and pagination ordering
CREATE INDEX IF NOT EXISTS idx_premium_access_logs_created_at
  ON public.premium_access_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_premium_access_logs_user_id
  ON public.premium_access_logs (user_id) WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_premium_access_logs_resource
  ON public.premium_access_logs (resource);

CREATE INDEX IF NOT EXISTS idx_premium_access_logs_outcome_created_at
  ON public.premium_access_logs (outcome, created_at DESC);

-- Retention: deletes logs older than N days (default 90). Returns deleted count.
CREATE OR REPLACE FUNCTION public.purge_old_premium_access_logs(retention_days int DEFAULT 90)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted_count int;
BEGIN
  IF retention_days IS NULL OR retention_days < 1 THEN
    retention_days := 90;
  END IF;

  DELETE FROM public.premium_access_logs
  WHERE created_at < now() - make_interval(days => retention_days);
  GET DIAGNOSTICS deleted_count = ROW_COUNT;

  RETURN deleted_count;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_old_premium_access_logs(int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.purge_old_premium_access_logs(int) TO service_role;
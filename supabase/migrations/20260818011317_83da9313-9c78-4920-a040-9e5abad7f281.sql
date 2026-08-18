CREATE TABLE public.teacher_payout_details (
  user_id uuid PRIMARY KEY,
  payout jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_payout_details TO authenticated;
GRANT ALL ON public.teacher_payout_details TO service_role;

ALTER TABLE public.teacher_payout_details ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can read own payout details"
  ON public.teacher_payout_details FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role));

CREATE POLICY "Owner can insert own payout details"
  ON public.teacher_payout_details FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Owner can update own payout details"
  ON public.teacher_payout_details FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Owner can delete own payout details"
  ON public.teacher_payout_details FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE TRIGGER trg_teacher_payout_details_updated
  BEFORE UPDATE ON public.teacher_payout_details
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

INSERT INTO public.teacher_payout_details (user_id, payout)
SELECT user_id, COALESCE(payout, '{}'::jsonb)
FROM public.teacher_profiles
WHERE payout IS NOT NULL AND payout <> '{}'::jsonb
ON CONFLICT (user_id) DO NOTHING;

ALTER TABLE public.teacher_profiles DROP COLUMN payout;
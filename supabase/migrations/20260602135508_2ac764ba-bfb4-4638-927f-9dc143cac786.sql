CREATE OR REPLACE FUNCTION public.set_class_invite_code()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.invite_code IS NULL
     OR length(NEW.invite_code) = 0
     OR NEW.invite_code = '______'
     OR NEW.invite_code !~ '^[A-HJKMNP-Z2-9]{6}$' THEN
    NEW.invite_code := public.generate_class_invite_code();
  END IF;
  RETURN NEW;
END $$;
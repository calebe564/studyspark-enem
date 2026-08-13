UPDATE auth.users SET email_confirmed_at = now() WHERE email = 'qa.teacher.aug13@example.com' AND email_confirmed_at IS NULL;
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'teacher'::app_role FROM auth.users WHERE email = 'qa.teacher.aug13@example.com'
ON CONFLICT DO NOTHING;
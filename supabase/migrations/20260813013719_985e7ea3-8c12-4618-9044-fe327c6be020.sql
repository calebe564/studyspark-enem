DELETE FROM public.user_roles WHERE user_id = (SELECT id FROM auth.users WHERE email = 'qa.teacher.aug13@example.com');
DELETE FROM auth.users WHERE email = 'qa.teacher.aug13@example.com';
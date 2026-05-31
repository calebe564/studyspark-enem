
-- 1) Adicionar novos roles ao enum (student, teacher)
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'student';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'teacher';

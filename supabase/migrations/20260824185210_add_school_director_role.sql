-- Nova role para o módulo de Escolas Parceiras: o diretor/gestor escolar.
-- Isolada em migração própria (mesmo padrão já usado neste projeto para toda
-- alteração de enum, ex: 'super_admin', 'student', 'teacher').
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'school_director';

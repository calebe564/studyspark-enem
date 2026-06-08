
-- ============= COMMUNITY: GROUPS + FORUM =============

CREATE TABLE public.community_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'geral', -- materia, curso, faculdade, geral
  cover_emoji text DEFAULT '📚',
  color text DEFAULT 'primary',
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  is_official boolean NOT NULL DEFAULT false,
  is_private boolean NOT NULL DEFAULT false,
  member_count int NOT NULL DEFAULT 0,
  post_count int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.community_groups TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.community_groups TO authenticated;
GRANT ALL ON public.community_groups TO service_role;
ALTER TABLE public.community_groups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "groups public read" ON public.community_groups
  FOR SELECT USING (true);
CREATE POLICY "groups insert own" ON public.community_groups
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "groups owner update" ON public.community_groups
  FOR UPDATE TO authenticated USING (auth.uid() = owner_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "groups owner delete" ON public.community_groups
  FOR DELETE TO authenticated USING (auth.uid() = owner_id OR public.has_role(auth.uid(),'admin'));

-- ---------------- MEMBERS ----------------

CREATE TABLE public.community_group_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.community_groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member', -- owner, moderator, member
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (group_id, user_id)
);

GRANT SELECT ON public.community_group_members TO authenticated;
GRANT INSERT, DELETE ON public.community_group_members TO authenticated;
GRANT ALL ON public.community_group_members TO service_role;
ALTER TABLE public.community_group_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "members read auth" ON public.community_group_members
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "members join self" ON public.community_group_members
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "members leave self" ON public.community_group_members
  FOR DELETE TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.is_group_member(_user uuid, _group uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.community_group_members WHERE group_id = _group AND user_id = _user)
$$;

CREATE OR REPLACE FUNCTION public.sync_group_member_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.community_groups SET member_count = member_count + 1 WHERE id = NEW.group_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.community_groups SET member_count = GREATEST(member_count - 1, 0) WHERE id = OLD.group_id;
  END IF;
  RETURN NULL;
END $$;

CREATE TRIGGER community_group_members_count
AFTER INSERT OR DELETE ON public.community_group_members
FOR EACH ROW EXECUTE FUNCTION public.sync_group_member_count();

CREATE OR REPLACE FUNCTION public.add_group_owner_as_member()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.community_group_members (group_id, user_id, role)
  VALUES (NEW.id, NEW.owner_id, 'owner')
  ON CONFLICT (group_id, user_id) DO NOTHING;
  RETURN NEW;
END $$;

CREATE TRIGGER community_groups_owner_member
AFTER INSERT ON public.community_groups
FOR EACH ROW EXECUTE FUNCTION public.add_group_owner_as_member();

-- ---------------- POSTS ----------------

CREATE TABLE public.community_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid REFERENCES public.community_groups(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text,
  kind text NOT NULL DEFAULT 'discussion', -- discussion, question, resource, achievement
  tags text[] NOT NULL DEFAULT '{}',
  score int NOT NULL DEFAULT 0,
  comment_count int NOT NULL DEFAULT 0,
  is_pinned boolean NOT NULL DEFAULT false,
  is_locked boolean NOT NULL DEFAULT false,
  is_removed boolean NOT NULL DEFAULT false,
  moderation_status text NOT NULL DEFAULT 'approved', -- approved, flagged, blocked
  moderation_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.community_posts TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.community_posts TO authenticated;
GRANT ALL ON public.community_posts TO service_role;
ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "posts public read" ON public.community_posts
  FOR SELECT USING (NOT is_removed AND moderation_status <> 'blocked');
CREATE POLICY "posts admin read" ON public.community_posts
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin') OR author_id = auth.uid());
CREATE POLICY "posts insert own" ON public.community_posts
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);
CREATE POLICY "posts update own" ON public.community_posts
  FOR UPDATE TO authenticated USING (auth.uid() = author_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "posts delete own" ON public.community_posts
  FOR DELETE TO authenticated USING (auth.uid() = author_id OR public.has_role(auth.uid(),'admin'));

CREATE INDEX community_posts_group_created ON public.community_posts (group_id, created_at DESC);
CREATE INDEX community_posts_score ON public.community_posts (score DESC, created_at DESC);

CREATE OR REPLACE FUNCTION public.sync_group_post_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.group_id IS NOT NULL THEN
    UPDATE public.community_groups SET post_count = post_count + 1 WHERE id = NEW.group_id;
  ELSIF TG_OP = 'DELETE' AND OLD.group_id IS NOT NULL THEN
    UPDATE public.community_groups SET post_count = GREATEST(post_count - 1, 0) WHERE id = OLD.group_id;
  END IF;
  RETURN NULL;
END $$;

CREATE TRIGGER community_posts_count
AFTER INSERT OR DELETE ON public.community_posts
FOR EACH ROW EXECUTE FUNCTION public.sync_group_post_count();

-- ---------------- VOTES ----------------

CREATE TABLE public.community_post_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  value smallint NOT NULL CHECK (value IN (-1, 1)),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id, user_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.community_post_votes TO authenticated;
GRANT ALL ON public.community_post_votes TO service_role;
ALTER TABLE public.community_post_votes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "votes read own" ON public.community_post_votes
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "votes write own" ON public.community_post_votes
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "votes update own" ON public.community_post_votes
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "votes delete own" ON public.community_post_votes
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.sync_post_score()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.community_posts SET score = score + NEW.value WHERE id = NEW.post_id;
  ELSIF TG_OP = 'UPDATE' THEN
    UPDATE public.community_posts SET score = score + (NEW.value - OLD.value) WHERE id = NEW.post_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.community_posts SET score = score - OLD.value WHERE id = OLD.post_id;
  END IF;
  RETURN NULL;
END $$;

CREATE TRIGGER community_post_votes_score
AFTER INSERT OR UPDATE OR DELETE ON public.community_post_votes
FOR EACH ROW EXECUTE FUNCTION public.sync_post_score();

-- ---------------- COMMENTS ----------------

CREATE TABLE public.community_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.community_comments(id) ON DELETE CASCADE,
  body text NOT NULL,
  is_removed boolean NOT NULL DEFAULT false,
  moderation_status text NOT NULL DEFAULT 'approved',
  moderation_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.community_comments TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.community_comments TO authenticated;
GRANT ALL ON public.community_comments TO service_role;
ALTER TABLE public.community_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "comments public read" ON public.community_comments
  FOR SELECT USING (NOT is_removed AND moderation_status <> 'blocked');
CREATE POLICY "comments admin read" ON public.community_comments
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin') OR author_id = auth.uid());
CREATE POLICY "comments insert own" ON public.community_comments
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);
CREATE POLICY "comments update own" ON public.community_comments
  FOR UPDATE TO authenticated USING (auth.uid() = author_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "comments delete own" ON public.community_comments
  FOR DELETE TO authenticated USING (auth.uid() = author_id OR public.has_role(auth.uid(),'admin'));

CREATE INDEX community_comments_post ON public.community_comments (post_id, created_at);

CREATE OR REPLACE FUNCTION public.sync_post_comment_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.community_posts SET comment_count = comment_count + 1 WHERE id = NEW.post_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.community_posts SET comment_count = GREATEST(comment_count - 1, 0) WHERE id = OLD.post_id;
  END IF;
  RETURN NULL;
END $$;

CREATE TRIGGER community_comments_count
AFTER INSERT OR DELETE ON public.community_comments
FOR EACH ROW EXECUTE FUNCTION public.sync_post_comment_count();

-- ---------------- SAVES ----------------

CREATE TABLE public.community_post_saves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id, user_id)
);

GRANT SELECT, INSERT, DELETE ON public.community_post_saves TO authenticated;
GRANT ALL ON public.community_post_saves TO service_role;
ALTER TABLE public.community_post_saves ENABLE ROW LEVEL SECURITY;

CREATE POLICY "saves read own" ON public.community_post_saves
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "saves insert own" ON public.community_post_saves
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "saves delete own" ON public.community_post_saves
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ---------------- REPORTS ----------------

CREATE TABLE public.community_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('post','comment')),
  target_id uuid NOT NULL,
  reason text NOT NULL,
  details text,
  status text NOT NULL DEFAULT 'pending', -- pending, reviewed, dismissed, actioned
  resolved_by uuid REFERENCES auth.users(id),
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.community_reports TO authenticated;
GRANT UPDATE, DELETE ON public.community_reports TO authenticated;
GRANT ALL ON public.community_reports TO service_role;
ALTER TABLE public.community_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "reports read own or admin" ON public.community_reports
  FOR SELECT TO authenticated USING (reporter_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "reports insert own" ON public.community_reports
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = reporter_id);
CREATE POLICY "reports admin update" ON public.community_reports
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE INDEX community_reports_status ON public.community_reports (status, created_at DESC);

-- ---------------- SEED OFFICIAL GROUPS ----------------

-- (vazio por enquanto; usuário/admin pode criar via UI)

-- ---------------- updated_at ----------------

CREATE TRIGGER community_groups_updated BEFORE UPDATE ON public.community_groups
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER community_posts_updated BEFORE UPDATE ON public.community_posts
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

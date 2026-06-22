
-- 1) Teacher application files: only owner or super_admin can read
DROP POLICY IF EXISTS "Owner can read own application files" ON public.teacher_application_files;
CREATE POLICY "Owner or super admin can read application files"
  ON public.teacher_application_files
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_super_admin(auth.uid()));

-- 2) community_groups: hide private groups from non-members
DROP POLICY IF EXISTS "groups public read" ON public.community_groups;
CREATE POLICY "groups read scoped"
  ON public.community_groups
  FOR SELECT
  TO public
  USING (
    is_private = false
    OR (auth.uid() IS NOT NULL AND (owner_id = auth.uid() OR public.is_group_member(auth.uid(), id)))
  );

-- 3) community_posts: restrict reads inside private groups to members
DROP POLICY IF EXISTS "posts public read" ON public.community_posts;
CREATE POLICY "posts read scoped"
  ON public.community_posts
  FOR SELECT
  TO public
  USING (
    NOT is_removed
    AND moderation_status <> 'blocked'
    AND (
      group_id IS NULL
      OR NOT COALESCE((SELECT is_private FROM public.community_groups WHERE id = group_id), false)
      OR (auth.uid() IS NOT NULL AND public.is_group_member(auth.uid(), group_id))
    )
  );

-- 4) community_comments: same restriction via parent post's group
DROP POLICY IF EXISTS "comments public read" ON public.community_comments;
CREATE POLICY "comments read scoped"
  ON public.community_comments
  FOR SELECT
  TO public
  USING (
    NOT is_removed
    AND moderation_status <> 'blocked'
    AND (
      NOT EXISTS (
        SELECT 1 FROM public.community_posts p
        WHERE p.id = community_comments.post_id
          AND p.group_id IS NOT NULL
          AND COALESCE((SELECT is_private FROM public.community_groups g WHERE g.id = p.group_id), false) = true
      )
      OR (
        auth.uid() IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM public.community_posts p
          WHERE p.id = community_comments.post_id
            AND public.is_group_member(auth.uid(), p.group_id)
        )
      )
    )
  );

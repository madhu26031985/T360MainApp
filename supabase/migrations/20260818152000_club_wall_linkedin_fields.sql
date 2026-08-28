/*
  Club Wall LinkedIn-style fields: optional location, comments, and saves.
*/

ALTER TABLE public.club_wall_posts
  ADD COLUMN IF NOT EXISTS location text NOT NULL DEFAULT '';

ALTER TABLE public.club_wall_posts
  DROP CONSTRAINT IF EXISTS club_wall_posts_location_len;

ALTER TABLE public.club_wall_posts
  ADD CONSTRAINT club_wall_posts_location_len CHECK (char_length(location) <= 120);

CREATE TABLE IF NOT EXISTS public.club_wall_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.club_wall_posts (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.app_user_profiles (id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT club_wall_comments_body_len CHECK (char_length(btrim(body)) > 0 AND char_length(body) <= 500)
);

CREATE INDEX IF NOT EXISTS idx_club_wall_comments_post_created
  ON public.club_wall_comments (post_id, created_at ASC);

CREATE TABLE IF NOT EXISTS public.club_wall_saves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.club_wall_posts (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.app_user_profiles (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT club_wall_saves_post_user_unique UNIQUE (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_club_wall_saves_user_id ON public.club_wall_saves (user_id);

ALTER TABLE public.club_wall_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_wall_saves ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Club members can read club wall comments"
  ON public.club_wall_comments FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.club_wall_posts p
      JOIN public.app_club_user_relationship r ON r.club_id = p.club_id
      WHERE p.id = club_wall_comments.post_id
        AND r.user_id = auth.uid()
        AND r.is_authenticated = true
    )
  );

CREATE POLICY "Club members can insert club wall comments"
  ON public.club_wall_comments FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.club_wall_posts p
      JOIN public.app_club_user_relationship r ON r.club_id = p.club_id
      WHERE p.id = club_wall_comments.post_id
        AND r.user_id = auth.uid()
        AND r.is_authenticated = true
    )
  );

CREATE POLICY "Authors and Excomm can delete club wall comments"
  ON public.club_wall_comments FOR DELETE TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.club_wall_posts p
      JOIN public.app_club_user_relationship r ON r.club_id = p.club_id
      WHERE p.id = club_wall_comments.post_id
        AND r.user_id = auth.uid()
        AND r.is_authenticated = true
        AND r.role IN ('excomm', 'club_leader')
    )
  );

CREATE POLICY "Club members can read club wall saves"
  ON public.club_wall_saves FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Club members can save club wall posts"
  ON public.club_wall_saves FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.club_wall_posts p
      JOIN public.app_club_user_relationship r ON r.club_id = p.club_id
      WHERE p.id = club_wall_saves.post_id
        AND r.user_id = auth.uid()
        AND r.is_authenticated = true
    )
  );

CREATE POLICY "Members can unsave club wall posts"
  ON public.club_wall_saves FOR DELETE TO authenticated
  USING (user_id = auth.uid());

GRANT SELECT, INSERT, DELETE ON public.club_wall_comments TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.club_wall_saves TO authenticated;

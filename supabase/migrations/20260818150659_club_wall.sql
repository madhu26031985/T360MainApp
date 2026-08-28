/*
  # Club Wall

  Photos posted by ExComm; club members can heart. Files live in Storage;
  this migration stores post metadata and likes.

  - `club_wall_posts`: photo URL/path, caption, author, club
  - `club_wall_likes`: one heart per member per post
  - `club-wall` storage bucket (public read, ExComm write)
  - RLS: members read/heart; ExComm insert/delete posts
*/

CREATE TABLE public.club_wall_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id uuid NOT NULL REFERENCES public.clubs (id) ON DELETE CASCADE,
  author_id uuid REFERENCES public.app_user_profiles (id) ON DELETE SET NULL,
  image_path text NOT NULL,
  image_url text NOT NULL,
  caption text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT club_wall_posts_caption_len CHECK (char_length(caption) <= 500)
);

CREATE INDEX idx_club_wall_posts_club_created
  ON public.club_wall_posts (club_id, created_at DESC);

CREATE TABLE public.club_wall_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.club_wall_posts (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.app_user_profiles (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT club_wall_likes_post_user_unique UNIQUE (post_id, user_id)
);

CREATE INDEX idx_club_wall_likes_post_id ON public.club_wall_likes (post_id);
CREATE INDEX idx_club_wall_likes_user_id ON public.club_wall_likes (user_id);

ALTER TABLE public.club_wall_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_wall_likes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Club members can read club wall posts"
  ON public.club_wall_posts FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.app_club_user_relationship r
      WHERE r.club_id = club_wall_posts.club_id
        AND r.user_id = auth.uid()
        AND r.is_authenticated = true
    )
  );

CREATE POLICY "Excomm can insert club wall posts"
  ON public.club_wall_posts FOR INSERT
  TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.app_club_user_relationship r
      WHERE r.club_id = club_wall_posts.club_id
        AND r.user_id = auth.uid()
        AND r.is_authenticated = true
        AND r.role IN ('excomm', 'club_leader')
    )
  );

CREATE POLICY "Excomm can delete club wall posts"
  ON public.club_wall_posts FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.app_club_user_relationship r
      WHERE r.club_id = club_wall_posts.club_id
        AND r.user_id = auth.uid()
        AND r.is_authenticated = true
        AND r.role IN ('excomm', 'club_leader')
    )
  );

CREATE POLICY "Club members can read club wall likes"
  ON public.club_wall_likes FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.club_wall_posts p
      JOIN public.app_club_user_relationship r ON r.club_id = p.club_id
      WHERE p.id = club_wall_likes.post_id
        AND r.user_id = auth.uid()
        AND r.is_authenticated = true
    )
  );

CREATE POLICY "Club members can heart club wall posts"
  ON public.club_wall_likes FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.club_wall_posts p
      JOIN public.app_club_user_relationship r ON r.club_id = p.club_id
      WHERE p.id = club_wall_likes.post_id
        AND r.user_id = auth.uid()
        AND r.is_authenticated = true
    )
  );

CREATE POLICY "Members can remove their own club wall hearts"
  ON public.club_wall_likes FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

GRANT SELECT, INSERT, DELETE ON public.club_wall_posts TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.club_wall_likes TO authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'club-wall',
  'club-wall',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Anyone can view club wall images"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'club-wall');

CREATE POLICY "Excomm can upload club wall images"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'club-wall'
    AND EXISTS (
      SELECT 1 FROM public.app_club_user_relationship r
      WHERE r.user_id = auth.uid()
        AND r.is_authenticated = true
        AND r.role IN ('excomm', 'club_leader')
        AND r.club_id::text = (storage.foldername(name))[1]
    )
  );

CREATE POLICY "Excomm can update club wall images"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'club-wall'
    AND EXISTS (
      SELECT 1 FROM public.app_club_user_relationship r
      WHERE r.user_id = auth.uid()
        AND r.is_authenticated = true
        AND r.role IN ('excomm', 'club_leader')
        AND r.club_id::text = (storage.foldername(name))[1]
    )
  )
  WITH CHECK (
    bucket_id = 'club-wall'
    AND EXISTS (
      SELECT 1 FROM public.app_club_user_relationship r
      WHERE r.user_id = auth.uid()
        AND r.is_authenticated = true
        AND r.role IN ('excomm', 'club_leader')
        AND r.club_id::text = (storage.foldername(name))[1]
    )
  );

CREATE POLICY "Excomm can delete club wall images"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'club-wall'
    AND EXISTS (
      SELECT 1 FROM public.app_club_user_relationship r
      WHERE r.user_id = auth.uid()
        AND r.is_authenticated = true
        AND r.role IN ('excomm', 'club_leader')
        AND r.club_id::text = (storage.foldername(name))[1]
    )
  );

COMMENT ON TABLE public.club_wall_posts IS 'Club Wall photos; ExComm posts and deletes; members can heart.';
COMMENT ON TABLE public.club_wall_likes IS 'One heart per club member per Club Wall post.';

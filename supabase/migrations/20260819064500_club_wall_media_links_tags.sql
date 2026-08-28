/*
  Club Wall: multiple photos/videos, YouTube, external links, people tags.
  JPG/JPEG explicitly allowed. image_path/url become optional (link-only posts).
*/

ALTER TABLE public.club_wall_posts
  ALTER COLUMN image_path DROP NOT NULL;

ALTER TABLE public.club_wall_posts
  ALTER COLUMN image_url DROP NOT NULL;

ALTER TABLE public.club_wall_posts
  ADD COLUMN IF NOT EXISTS youtube_url text NOT NULL DEFAULT '';

ALTER TABLE public.club_wall_posts
  ADD COLUMN IF NOT EXISTS external_url text NOT NULL DEFAULT '';

ALTER TABLE public.club_wall_posts
  DROP CONSTRAINT IF EXISTS club_wall_posts_youtube_len;
ALTER TABLE public.club_wall_posts
  ADD CONSTRAINT club_wall_posts_youtube_len CHECK (char_length(youtube_url) <= 300);

ALTER TABLE public.club_wall_posts
  DROP CONSTRAINT IF EXISTS club_wall_posts_external_len;
ALTER TABLE public.club_wall_posts
  ADD CONSTRAINT club_wall_posts_external_len CHECK (char_length(external_url) <= 500);

CREATE TABLE IF NOT EXISTS public.club_wall_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.club_wall_posts (id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('image', 'video')),
  storage_path text NOT NULL,
  public_url text NOT NULL,
  mime_type text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_club_wall_media_post
  ON public.club_wall_media (post_id, sort_order);

CREATE TABLE IF NOT EXISTS public.club_wall_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.club_wall_posts (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.app_user_profiles (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT club_wall_tags_post_user_unique UNIQUE (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_club_wall_tags_post ON public.club_wall_tags (post_id);

ALTER TABLE public.club_wall_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_wall_tags ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Club members can read club wall media"
  ON public.club_wall_media FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.club_wall_posts p
      JOIN public.app_club_user_relationship r ON r.club_id = p.club_id
      WHERE p.id = club_wall_media.post_id
        AND r.user_id = auth.uid()
        AND r.is_authenticated = true
    )
  );

CREATE POLICY "Excomm can insert club wall media"
  ON public.club_wall_media FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.club_wall_posts p
      JOIN public.app_club_user_relationship r ON r.club_id = p.club_id
      WHERE p.id = club_wall_media.post_id
        AND r.user_id = auth.uid()
        AND r.is_authenticated = true
        AND r.role IN ('excomm', 'club_leader')
    )
  );

CREATE POLICY "Excomm can delete club wall media"
  ON public.club_wall_media FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.club_wall_posts p
      JOIN public.app_club_user_relationship r ON r.club_id = p.club_id
      WHERE p.id = club_wall_media.post_id
        AND r.user_id = auth.uid()
        AND r.is_authenticated = true
        AND r.role IN ('excomm', 'club_leader')
    )
  );

CREATE POLICY "Club members can read club wall tags"
  ON public.club_wall_tags FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.club_wall_posts p
      JOIN public.app_club_user_relationship r ON r.club_id = p.club_id
      WHERE p.id = club_wall_tags.post_id
        AND r.user_id = auth.uid()
        AND r.is_authenticated = true
    )
  );

CREATE POLICY "Excomm can insert club wall tags"
  ON public.club_wall_tags FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.club_wall_posts p
      JOIN public.app_club_user_relationship r ON r.club_id = p.club_id
      WHERE p.id = club_wall_tags.post_id
        AND r.user_id = auth.uid()
        AND r.is_authenticated = true
        AND r.role IN ('excomm', 'club_leader')
    )
  );

CREATE POLICY "Excomm can delete club wall tags"
  ON public.club_wall_tags FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.club_wall_posts p
      JOIN public.app_club_user_relationship r ON r.club_id = p.club_id
      WHERE p.id = club_wall_tags.post_id
        AND r.user_id = auth.uid()
        AND r.is_authenticated = true
        AND r.role IN ('excomm', 'club_leader')
    )
  );

GRANT SELECT, INSERT, DELETE ON public.club_wall_media TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.club_wall_tags TO authenticated;

INSERT INTO public.club_wall_media (post_id, kind, storage_path, public_url, mime_type, sort_order)
SELECT p.id, 'image', COALESCE(p.image_path, ''), p.image_url, 'image/jpeg', 0
FROM public.club_wall_posts p
WHERE p.image_url IS NOT NULL AND btrim(p.image_url) <> ''
  AND NOT EXISTS (SELECT 1 FROM public.club_wall_media m WHERE m.post_id = p.id);

UPDATE storage.buckets
SET
  file_size_limit = 52428800,
  allowed_mime_types = ARRAY[
    'image/jpeg',
    'image/jpg',
    'image/pjpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/heic',
    'image/heif',
    'video/mp4',
    'video/quicktime',
    'video/webm',
    'video/3gpp',
    'video/x-m4v'
  ]
WHERE id = 'club-wall';

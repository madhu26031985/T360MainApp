/*
  Private storage + database records for completed (uploaded) evaluation PDFs.

  View / download is limited to:
    - the booked speaker
    - the booked evaluator
    - the club VPE (ExComm VP Education)

  Files live in a private bucket; the app uses short-lived signed URLs.
*/

CREATE OR REPLACE FUNCTION public.is_club_vpe(p_club_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    auth.uid() IS NOT NULL
    AND (
      EXISTS (
        SELECT 1
        FROM public.club_profiles cp
        WHERE cp.club_id = p_club_id
          AND cp.vpe_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1
        FROM public.app_club_user_relationship r
        WHERE r.club_id = p_club_id
          AND r.user_id = auth.uid()
          AND COALESCE(r.is_authenticated, true) = true
          AND lower(COALESCE(r.role, '')) = 'vpe'
      )
    );
$$;

COMMENT ON FUNCTION public.is_club_vpe(uuid) IS
  'True when the current user is the club VPE (club_profiles.vpe_id or relationship role vpe).';

CREATE OR REPLACE FUNCTION public.can_view_uploaded_evaluation_form(
  p_club_id uuid,
  p_speaker_id uuid,
  p_evaluator_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    auth.uid() IS NOT NULL
    AND (
      (p_speaker_id IS NOT NULL AND p_speaker_id = auth.uid())
      OR (p_evaluator_id IS NOT NULL AND p_evaluator_id = auth.uid())
      OR public.is_club_vpe(p_club_id)
    );
$$;

COMMENT ON FUNCTION public.can_view_uploaded_evaluation_form(uuid, uuid, uuid) IS
  'Speaker, evaluator, or club VPE may view a completed evaluation form.';

REVOKE ALL ON FUNCTION public.is_club_vpe(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.can_view_uploaded_evaluation_form(uuid, uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_club_vpe(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_uploaded_evaluation_form(uuid, uuid, uuid) TO authenticated;

CREATE TABLE IF NOT EXISTS public.app_uploaded_evaluation_forms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id uuid NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  meeting_id uuid NOT NULL REFERENCES public.app_club_meeting(id) ON DELETE CASCADE,
  pair_number integer NOT NULL CHECK (pair_number BETWEEN 1 AND 5),
  speaker_role_name text NOT NULL,
  evaluator_role_name text NOT NULL,
  speaker_id uuid REFERENCES public.app_user_profiles(id) ON DELETE SET NULL,
  evaluator_id uuid REFERENCES public.app_user_profiles(id) ON DELETE SET NULL,
  storage_bucket text NOT NULL DEFAULT 'uploaded-evaluation-forms',
  storage_path text NOT NULL,
  original_file_name text,
  file_size_bytes bigint,
  content_type text NOT NULL DEFAULT 'application/pdf',
  uploaded_by uuid REFERENCES public.app_user_profiles(id) ON DELETE SET NULL,
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT app_uploaded_evaluation_forms_meeting_pair_key UNIQUE (meeting_id, pair_number),
  CONSTRAINT app_uploaded_evaluation_forms_storage_path_key UNIQUE (storage_path)
);

COMMENT ON TABLE public.app_uploaded_evaluation_forms IS
  'Completed prepared-speech evaluation PDFs. Visible only to speaker, evaluator, and club VPE.';

CREATE INDEX IF NOT EXISTS idx_uploaded_eval_forms_club
  ON public.app_uploaded_evaluation_forms (club_id);
CREATE INDEX IF NOT EXISTS idx_uploaded_eval_forms_speaker
  ON public.app_uploaded_evaluation_forms (speaker_id);
CREATE INDEX IF NOT EXISTS idx_uploaded_eval_forms_evaluator
  ON public.app_uploaded_evaluation_forms (evaluator_id);

ALTER TABLE public.app_uploaded_evaluation_forms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Speaker evaluator or VPE can view uploaded evaluation forms"
  ON public.app_uploaded_evaluation_forms;
CREATE POLICY "Speaker evaluator or VPE can view uploaded evaluation forms"
  ON public.app_uploaded_evaluation_forms
  FOR SELECT
  TO authenticated
  USING (
    public.can_view_uploaded_evaluation_form(club_id, speaker_id, evaluator_id)
  );

DROP POLICY IF EXISTS "Speaker evaluator or VPE can insert uploaded evaluation forms"
  ON public.app_uploaded_evaluation_forms;
CREATE POLICY "Speaker evaluator or VPE can insert uploaded evaluation forms"
  ON public.app_uploaded_evaluation_forms
  FOR INSERT
  TO authenticated
  WITH CHECK (
    club_id = (SELECT m.club_id FROM public.app_club_meeting m WHERE m.id = meeting_id)
    AND public.can_view_uploaded_evaluation_form(club_id, speaker_id, evaluator_id)
    AND (
      speaker_id IS NULL
      OR speaker_id = (
        SELECT r.assigned_user_id
        FROM public.app_meeting_roles_management r
        WHERE r.meeting_id = meeting_id
          AND r.role_name = speaker_role_name
        LIMIT 1
      )
    )
    AND (
      evaluator_id IS NULL
      OR evaluator_id = (
        SELECT r.assigned_user_id
        FROM public.app_meeting_roles_management r
        WHERE r.meeting_id = meeting_id
          AND r.role_name = evaluator_role_name
        LIMIT 1
      )
    )
  );

DROP POLICY IF EXISTS "Speaker evaluator or VPE can update uploaded evaluation forms"
  ON public.app_uploaded_evaluation_forms;
CREATE POLICY "Speaker evaluator or VPE can update uploaded evaluation forms"
  ON public.app_uploaded_evaluation_forms
  FOR UPDATE
  TO authenticated
  USING (
    public.can_view_uploaded_evaluation_form(club_id, speaker_id, evaluator_id)
  )
  WITH CHECK (
    public.can_view_uploaded_evaluation_form(club_id, speaker_id, evaluator_id)
  );

DROP POLICY IF EXISTS "VPE can delete uploaded evaluation forms"
  ON public.app_uploaded_evaluation_forms;
CREATE POLICY "VPE can delete uploaded evaluation forms"
  ON public.app_uploaded_evaluation_forms
  FOR DELETE
  TO authenticated
  USING (public.is_club_vpe(club_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.app_uploaded_evaluation_forms TO authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'uploaded-evaluation-forms',
  'uploaded-evaluation-forms',
  false,
  10485760,
  ARRAY['application/pdf']::text[]
)
ON CONFLICT (id) DO UPDATE
SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Allowed roles can upload completed evaluation PDFs"
  ON storage.objects;
CREATE POLICY "Allowed roles can upload completed evaluation PDFs"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'uploaded-evaluation-forms'
    AND (
      public.is_club_vpe(((storage.foldername(name))[1])::uuid)
      OR EXISTS (
        SELECT 1
        FROM public.app_meeting_roles_management r
        JOIN public.app_club_meeting m ON m.id = r.meeting_id
        WHERE m.id::text = (storage.foldername(name))[2]
          AND m.club_id::text = (storage.foldername(name))[1]
          AND r.assigned_user_id = auth.uid()
          AND (
            r.role_name ILIKE 'Prepared Speaker %'
            OR r.role_name ILIKE 'Evaluator %'
          )
      )
    )
  );

DROP POLICY IF EXISTS "Allowed roles can read completed evaluation PDFs"
  ON storage.objects;
CREATE POLICY "Allowed roles can read completed evaluation PDFs"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'uploaded-evaluation-forms'
    AND EXISTS (
      SELECT 1
      FROM public.app_uploaded_evaluation_forms f
      WHERE f.storage_path = name
        AND public.can_view_uploaded_evaluation_form(f.club_id, f.speaker_id, f.evaluator_id)
    )
  );

DROP POLICY IF EXISTS "Allowed roles can update completed evaluation PDFs"
  ON storage.objects;
CREATE POLICY "Allowed roles can update completed evaluation PDFs"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'uploaded-evaluation-forms'
    AND (
      public.is_club_vpe(((storage.foldername(name))[1])::uuid)
      OR EXISTS (
        SELECT 1
        FROM public.app_meeting_roles_management r
        JOIN public.app_club_meeting m ON m.id = r.meeting_id
        WHERE m.id::text = (storage.foldername(name))[2]
          AND m.club_id::text = (storage.foldername(name))[1]
          AND r.assigned_user_id = auth.uid()
          AND (
            r.role_name ILIKE 'Prepared Speaker %'
            OR r.role_name ILIKE 'Evaluator %'
          )
      )
    )
  )
  WITH CHECK (
    bucket_id = 'uploaded-evaluation-forms'
  );

DROP POLICY IF EXISTS "Allowed roles can delete completed evaluation PDFs"
  ON storage.objects;
CREATE POLICY "Allowed roles can delete completed evaluation PDFs"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'uploaded-evaluation-forms'
    AND (
      public.is_club_vpe(((storage.foldername(name))[1])::uuid)
      OR EXISTS (
        SELECT 1
        FROM public.app_uploaded_evaluation_forms f
        WHERE f.storage_path = name
          AND public.can_view_uploaded_evaluation_form(f.club_id, f.speaker_id, f.evaluator_id)
      )
    )
  );

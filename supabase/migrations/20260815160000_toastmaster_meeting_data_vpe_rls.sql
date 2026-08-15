/*
  Allow club VPE to manage toastmaster_meeting_data (theme, notes).
  UI already grants VPE edit access via isVPEClub; RLS previously only allowed assigned TMOD or ExComm.
*/

DROP POLICY IF EXISTS "Assigned TMOD or ExComm can insert theme data" ON public.toastmaster_meeting_data;
DROP POLICY IF EXISTS "Assigned TMOD or ExComm can update theme data" ON public.toastmaster_meeting_data;
DROP POLICY IF EXISTS "Assigned TMOD or ExComm can delete theme data" ON public.toastmaster_meeting_data;

CREATE POLICY "Assigned TMOD ExComm or VPE can insert theme data"
  ON public.toastmaster_meeting_data
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.app_club_user_relationship r
      WHERE r.club_id = toastmaster_meeting_data.club_id
        AND r.user_id = auth.uid()
        AND (
          toastmaster_meeting_data.toastmaster_user_id = auth.uid()
          OR r.role = 'excomm'
          OR EXISTS (
            SELECT 1
            FROM public.club_profiles cp
            WHERE cp.club_id = toastmaster_meeting_data.club_id
              AND cp.vpe_id = auth.uid()
          )
        )
    )
  );

CREATE POLICY "Assigned TMOD ExComm or VPE can update theme data"
  ON public.toastmaster_meeting_data
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.app_club_user_relationship r
      WHERE r.club_id = toastmaster_meeting_data.club_id
        AND r.user_id = auth.uid()
        AND (
          toastmaster_meeting_data.toastmaster_user_id = auth.uid()
          OR r.role = 'excomm'
          OR EXISTS (
            SELECT 1
            FROM public.club_profiles cp
            WHERE cp.club_id = toastmaster_meeting_data.club_id
              AND cp.vpe_id = auth.uid()
          )
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.app_club_user_relationship r
      WHERE r.club_id = toastmaster_meeting_data.club_id
        AND r.user_id = auth.uid()
        AND (
          toastmaster_meeting_data.toastmaster_user_id = auth.uid()
          OR r.role = 'excomm'
          OR EXISTS (
            SELECT 1
            FROM public.club_profiles cp
            WHERE cp.club_id = toastmaster_meeting_data.club_id
              AND cp.vpe_id = auth.uid()
          )
        )
    )
  );

CREATE POLICY "Assigned TMOD ExComm or VPE can delete theme data"
  ON public.toastmaster_meeting_data
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.app_club_user_relationship r
      WHERE r.club_id = toastmaster_meeting_data.club_id
        AND r.user_id = auth.uid()
        AND (
          toastmaster_meeting_data.toastmaster_user_id = auth.uid()
          OR r.role = 'excomm'
          OR EXISTS (
            SELECT 1
            FROM public.club_profiles cp
            WHERE cp.club_id = toastmaster_meeting_data.club_id
              AND cp.vpe_id = auth.uid()
          )
        )
    )
  );

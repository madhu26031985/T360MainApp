/*
  # Add Club Officer Election agenda section

  - club_officer_election_agenda JSONB on meeting_agenda_items (tagline + election segments)
  - Global template + backfill for existing meetings
*/

ALTER TABLE meeting_agenda_items
ADD COLUMN IF NOT EXISTS club_officer_election_agenda jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN meeting_agenda_items.club_officer_election_agenda IS
  'Club Officer Election section config: tagline and timed election ceremony segments.';

INSERT INTO agenda_item_templates (
  club_id,
  section_name,
  section_description,
  section_icon,
  section_order,
  default_duration_minutes,
  is_role_based,
  role_classification,
  is_active
)
SELECT
  NULL,
  'Club Officer Election',
  'Your Vote. Our Leadership. Our Future.',
  '🗳️',
  COALESCE((SELECT MAX(section_order) FROM agenda_item_templates WHERE club_id IS NULL), 0) + 1,
  30,
  true,
  'election_chair',
  true
WHERE NOT EXISTS (
  SELECT 1 FROM agenda_item_templates
  WHERE club_id IS NULL AND section_name = 'Club Officer Election'
);

INSERT INTO meeting_agenda_items (
  meeting_id,
  club_id,
  template_id,
  section_name,
  section_description,
  section_icon,
  section_order,
  duration_minutes,
  club_officer_election_agenda,
  is_auto_generated,
  is_visible
)
SELECT
  m.id,
  m.club_id,
  t.id,
  t.section_name,
  t.section_description,
  t.section_icon,
  COALESCE((SELECT MAX(mai.section_order) FROM meeting_agenda_items mai WHERE mai.meeting_id = m.id), 0) + 1,
  t.default_duration_minutes,
  jsonb_build_object(
    'tagline', 'Your Vote. Our Leadership. Our Future.',
    'segments', jsonb_build_array(
      jsonb_build_object('order', 1, 'title', 'Welcome & Election Overview', 'description', 'Explain the purpose and process', 'duration_minutes', 2),
      jsonb_build_object('order', 2, 'title', 'Introduction of Election Rules', 'description', 'Eligibility, voting process and guidelines', 'duration_minutes', 3),
      jsonb_build_object('order', 3, 'title', 'Nomination of Candidates', 'description', 'Present the nominated candidates for each office', 'duration_minutes', 5),
      jsonb_build_object('order', 4, 'title', 'Candidate Speeches', 'description', 'Brief introduction and vision from each candidate', 'duration_minutes', 8),
      jsonb_build_object('order', 5, 'title', 'Voting', 'description', 'Members cast their votes', 'duration_minutes', 5),
      jsonb_build_object('order', 6, 'title', 'Vote Counting & Verification', 'description', 'Counting of votes', 'duration_minutes', 3),
      jsonb_build_object('order', 7, 'title', 'Announcement of Results', 'description', 'Declare the elected officers', 'duration_minutes', 2),
      jsonb_build_object('order', 8, 'title', 'Congratulations & Closing', 'description', 'Welcome the incoming leadership team', 'duration_minutes', 2)
    )
  ),
  true,
  false
FROM app_club_meeting m
JOIN agenda_item_templates t ON t.section_name = 'Club Officer Election' AND t.club_id IS NULL
WHERE NOT EXISTS (
  SELECT 1 FROM meeting_agenda_items mai
  WHERE mai.meeting_id = m.id AND mai.section_name = 'Club Officer Election'
);

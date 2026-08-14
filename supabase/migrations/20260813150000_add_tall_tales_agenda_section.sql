/*
  # Add Tall Tales Session agenda section

  - tall_tales_agenda JSONB on meeting_agenda_items (tagline + session segments)
  - Global template + backfill for existing meetings
*/

ALTER TABLE meeting_agenda_items
ADD COLUMN IF NOT EXISTS tall_tales_agenda jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN meeting_agenda_items.tall_tales_agenda IS
  'Tall Tales Session config: tagline and timed session segments.';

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
  'Tall Tales Session',
  'Where Imagination Has No Limits!',
  '🎭',
  COALESCE((SELECT MAX(section_order) FROM agenda_item_templates WHERE club_id IS NULL), 0) + 1,
  20,
  true,
  'tall_tales_chair',
  true
WHERE NOT EXISTS (
  SELECT 1 FROM agenda_item_templates
  WHERE club_id IS NULL AND section_name = 'Tall Tales Session'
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
  tall_tales_agenda,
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
    'tagline', 'Where Imagination Has No Limits!',
    'segments', jsonb_build_array(
      jsonb_build_object('order', 1, 'title', 'Introduction & Rules', 'description', 'Explain the Tall Tales format, timing, and what makes a great story', 'duration_minutes', 3),
      jsonb_build_object('order', 2, 'title', 'Tall Tale Speeches', 'description', 'Members deliver creative, humorous, and imaginative tall tales', 'duration_minutes', 15),
      jsonb_build_object('order', 3, 'title', 'Voting & Winner Announcement', 'description', 'Vote for the best tall tale and congratulate the winner', 'duration_minutes', 2)
    )
  ),
  true,
  false
FROM app_club_meeting m
JOIN agenda_item_templates t ON t.section_name = 'Tall Tales Session' AND t.club_id IS NULL
WHERE NOT EXISTS (
  SELECT 1 FROM meeting_agenda_items mai
  WHERE mai.meeting_id = m.id AND mai.section_name = 'Tall Tales Session'
);

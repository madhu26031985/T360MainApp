/*
  # Add Moments of Truth agenda section

  - moments_of_truth_agenda JSONB on meeting_agenda_items (tagline + segment timings)
  - Global template + backfill for existing meetings
*/

ALTER TABLE meeting_agenda_items
ADD COLUMN IF NOT EXISTS moments_of_truth_agenda jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN meeting_agenda_items.moments_of_truth_agenda IS
  'Moments of Truth section config: tagline and timed discussion segments.';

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
  'Moments of Truth',
  'Discover. Reflect. Improve.',
  '✨',
  COALESCE((SELECT MAX(section_order) FROM agenda_item_templates WHERE club_id IS NULL), 0) + 1,
  30,
  true,
  'mot_facilitator',
  true
WHERE NOT EXISTS (
  SELECT 1 FROM agenda_item_templates
  WHERE club_id IS NULL AND section_name = 'Moments of Truth'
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
  moments_of_truth_agenda,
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
    'tagline', 'Discover. Reflect. Improve.',
    'segments', jsonb_build_array(
      jsonb_build_object('order', 1, 'title', 'Introduction', 'description', 'Explain what Moments of Truth is and the objective', 'duration_minutes', 2),
      jsonb_build_object('order', 2, 'title', 'First Impressions', 'description', 'What does a guest experience when they enter our club?', 'duration_minutes', 5),
      jsonb_build_object('order', 3, 'title', 'New Member Experience', 'description', 'What happens after someone joins?', 'duration_minutes', 5),
      jsonb_build_object('order', 4, 'title', 'Member Engagement', 'description', 'Are members actively participating?', 'duration_minutes', 5),
      jsonb_build_object('order', 5, 'title', 'Member Achievement & Recognition', 'description', 'Are members progressing and being recognized?', 'duration_minutes', 5),
      jsonb_build_object('order', 6, 'title', 'Renewal & Retention', 'description', 'Why would members want to renew?', 'duration_minutes', 5),
      jsonb_build_object('order', 7, 'title', 'Top 3 Actions', 'description', 'Agree on the three improvements the club should prioritize', 'duration_minutes', 3)
    )
  ),
  true,
  false
FROM app_club_meeting m
JOIN agenda_item_templates t ON t.section_name = 'Moments of Truth' AND t.club_id IS NULL
WHERE NOT EXISTS (
  SELECT 1 FROM meeting_agenda_items mai
  WHERE mai.meeting_id = m.id AND mai.section_name = 'Moments of Truth'
);

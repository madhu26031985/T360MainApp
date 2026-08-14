/*
  # Add Debate agenda section

  - debate_agenda JSONB on meeting_agenda_items (topics, teams, format timings)
  - Global Debate template + backfill for existing meetings
*/

ALTER TABLE meeting_agenda_items
ADD COLUMN IF NOT EXISTS debate_agenda jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN meeting_agenda_items.debate_agenda IS
  'Debate section config: section_title, topics, moderator/format timings, team_a/team_b speaker slots.';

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
  'Debate',
  'Two teams. Two perspectives. One engaging debate.',
  '⚖️',
  COALESCE((SELECT MAX(section_order) FROM agenda_item_templates WHERE club_id IS NULL), 0) + 1,
  24,
  true,
  'debate_moderator',
  true
WHERE NOT EXISTS (
  SELECT 1 FROM agenda_item_templates
  WHERE club_id IS NULL AND section_name = 'Debate'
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
  debate_agenda,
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
  '{}'::jsonb,
  true,
  false
FROM app_club_meeting m
JOIN agenda_item_templates t ON t.section_name = 'Debate' AND t.club_id IS NULL
WHERE NOT EXISTS (
  SELECT 1 FROM meeting_agenda_items mai
  WHERE mai.meeting_id = m.id AND mai.section_name = 'Debate'
);

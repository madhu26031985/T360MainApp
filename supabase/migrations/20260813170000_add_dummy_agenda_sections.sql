/*
  # Add Dummy 1 and Dummy 2 agenda sections

  Flexible placeholder sections (Meet-and-Greet style): editable description,
  duration, and visibility — no role assignment or structured JSONB config.
*/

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
  'Dummy 1',
  'Custom agenda section — edit this description for your meeting.',
  '📝',
  COALESCE((SELECT MAX(section_order) FROM agenda_item_templates WHERE club_id IS NULL), 0) + 1,
  15,
  false,
  NULL,
  true
WHERE NOT EXISTS (
  SELECT 1 FROM agenda_item_templates
  WHERE club_id IS NULL AND section_name = 'Dummy 1'
);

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
  'Dummy 2',
  'Additional custom section — edit this description for your meeting.',
  '📋',
  COALESCE((SELECT MAX(section_order) FROM agenda_item_templates WHERE club_id IS NULL), 0) + 1,
  15,
  false,
  NULL,
  true
WHERE NOT EXISTS (
  SELECT 1 FROM agenda_item_templates
  WHERE club_id IS NULL AND section_name = 'Dummy 2'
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
  true,
  false
FROM app_club_meeting m
JOIN agenda_item_templates t ON t.section_name = 'Dummy 1' AND t.club_id IS NULL
WHERE NOT EXISTS (
  SELECT 1 FROM meeting_agenda_items mai
  WHERE mai.meeting_id = m.id AND mai.section_name = 'Dummy 1'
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
  true,
  false
FROM app_club_meeting m
JOIN agenda_item_templates t ON t.section_name = 'Dummy 2' AND t.club_id IS NULL
WHERE NOT EXISTS (
  SELECT 1 FROM meeting_agenda_items mai
  WHERE mai.meeting_id = m.id AND mai.section_name = 'Dummy 2'
);

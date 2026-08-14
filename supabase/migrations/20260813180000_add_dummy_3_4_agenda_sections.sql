/*
  # Add Dummy 3 and Dummy 4 agenda sections

  Call-to-Order-style placeholder sections: editable title, assignable member,
  editable description, duration, and visibility.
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
  'Dummy 3',
  'Custom role section — assign a member and edit this description.',
  '👤',
  COALESCE((SELECT MAX(section_order) FROM agenda_item_templates WHERE club_id IS NULL), 0) + 1,
  5,
  true,
  NULL,
  true
WHERE NOT EXISTS (
  SELECT 1 FROM agenda_item_templates
  WHERE club_id IS NULL AND section_name = 'Dummy 3'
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
  'Dummy 4',
  'Additional custom role section — assign a member and edit this description.',
  '🎙️',
  COALESCE((SELECT MAX(section_order) FROM agenda_item_templates WHERE club_id IS NULL), 0) + 1,
  5,
  true,
  NULL,
  true
WHERE NOT EXISTS (
  SELECT 1 FROM agenda_item_templates
  WHERE club_id IS NULL AND section_name = 'Dummy 4'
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
JOIN agenda_item_templates t ON t.section_name = 'Dummy 3' AND t.club_id IS NULL
WHERE NOT EXISTS (
  SELECT 1 FROM meeting_agenda_items mai
  WHERE mai.meeting_id = m.id AND mai.section_name = 'Dummy 3'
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
JOIN agenda_item_templates t ON t.section_name = 'Dummy 4' AND t.club_id IS NULL
WHERE NOT EXISTS (
  SELECT 1 FROM meeting_agenda_items mai
  WHERE mai.meeting_id = m.id AND mai.section_name = 'Dummy 4'
);

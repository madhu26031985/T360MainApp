/*
  # Add Executive Committee Installation Ceremony agenda section

  - excomm_installation_agenda JSONB on meeting_agenda_items (tagline + ceremony segments)
  - Global template + backfill for existing meetings
*/

ALTER TABLE meeting_agenda_items
ADD COLUMN IF NOT EXISTS excomm_installation_agenda jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN meeting_agenda_items.excomm_installation_agenda IS
  'Executive Committee Installation Ceremony config: tagline and timed ceremony segments.';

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
  'Executive Committee Installation Ceremony',
  'Honour the Past. Lead the Future.',
  '🎖️',
  COALESCE((SELECT MAX(section_order) FROM agenda_item_templates WHERE club_id IS NULL), 0) + 1,
  24,
  true,
  'installing_officer',
  true
WHERE NOT EXISTS (
  SELECT 1 FROM agenda_item_templates
  WHERE club_id IS NULL AND section_name = 'Executive Committee Installation Ceremony'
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
  excomm_installation_agenda,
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
    'tagline', 'Honour the Past. Lead the Future.',
    'segments', jsonb_build_array(
      jsonb_build_object('order', 1, 'title', 'Welcome & Introduction', 'description', 'Purpose of the installation ceremony', 'duration_minutes', 2),
      jsonb_build_object('order', 2, 'title', 'Honouring the Outgoing Team', 'description', 'Recognition and appreciation', 'duration_minutes', 3),
      jsonb_build_object('order', 3, 'title', 'Introducing the Incoming Leaders', 'description', 'Introduction of the new Executive Committee', 'duration_minutes', 3),
      jsonb_build_object('order', 4, 'title', 'Oath of Office', 'description', 'Formal oath and commitment to serve', 'duration_minutes', 5),
      jsonb_build_object('order', 5, 'title', 'Passing of the Gavel', 'description', 'Symbolic transfer of leadership', 'duration_minutes', 2),
      jsonb_build_object('order', 6, 'title', 'President''s Acceptance Address', 'description', 'Vision and priorities for the new term', 'duration_minutes', 5),
      jsonb_build_object('order', 7, 'title', 'Leadership Team Commitment', 'description', 'Collective commitment to serve the club', 'duration_minutes', 2),
      jsonb_build_object('order', 8, 'title', 'Congratulations & Closing', 'description', 'Official conclusion of the ceremony', 'duration_minutes', 2)
    )
  ),
  true,
  false
FROM app_club_meeting m
JOIN agenda_item_templates t ON t.section_name = 'Executive Committee Installation Ceremony' AND t.club_id IS NULL
WHERE NOT EXISTS (
  SELECT 1 FROM meeting_agenda_items mai
  WHERE mai.meeting_id = m.id AND mai.section_name = 'Executive Committee Installation Ceremony'
);

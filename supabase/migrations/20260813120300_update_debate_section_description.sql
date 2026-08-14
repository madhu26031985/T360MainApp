/*
  # Update Debate section default description
*/

UPDATE agenda_item_templates
SET section_description = 'Two teams. Two perspectives. One engaging debate.'
WHERE section_name = 'Debate'
  AND section_description = 'A structured debate with two opposing teams.';

UPDATE meeting_agenda_items
SET section_description = 'Two teams. Two perspectives. One engaging debate.'
WHERE section_name = 'Debate'
  AND section_description = 'A structured debate with two opposing teams.'
  AND custom_notes IS NULL;

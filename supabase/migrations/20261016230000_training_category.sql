-- The Documents tab already uses documents.category for general vs training.
-- A training record also has its own course category (DDC, H2S, first aid…).

alter table documents
  add column training_category text;

alter table documents
  add constraint documents_training_category_chk
    check (training_category is null or training_category in (
      'DDC (HV) Training',
      'DDC (LV) Training',
      'DDC (HE) Training',
      'H2S Level-1 ATA',
      'H2S Level-2',
      'Fire Fighting',
      'First Aid',
      'ADNOC Medical Examination',
      'Onshore Induction + ADNOC Life Saving Rules',
      '3rd Party Certification',
      'RFID Card'
    ));

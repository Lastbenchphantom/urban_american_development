alter table public.projects
  add column if not exists building_height_label text,
  add column if not exists unit_sizes_summary text,
  add column if not exists shops_summary text,
  add column if not exists shop_sizes_summary text,
  add column if not exists parking_summary text,
  add column if not exists verification_notes text;

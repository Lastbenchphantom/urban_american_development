-- Add staff roles required by the property management console.
-- Enum values are committed in a separate migration before they are used.
alter type public.staff_role add value if not exists 'super_admin';
alter type public.staff_role add value if not exists 'editor';
alter type public.staff_role add value if not exists 'sales_manager';
alter type public.staff_role add value if not exists 'sales_agent';
alter type public.staff_role add value if not exists 'hr_manager';

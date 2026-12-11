-- Prevent staff from elevating their own role or reactivating their account.
-- Administrators may still manage other profiles through a privileged workflow.
create or replace function public.protect_profile_privileges()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if auth.uid() = old.id
     and not public.is_privileged_admin()
     and (
       new.role is distinct from old.role
       or new.is_active is distinct from old.is_active
       or new.id is distinct from old.id
     ) then
    raise exception 'staff cannot change their own role or account status';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_privileges on public.profiles;
create trigger profiles_protect_privileges
  before update on public.profiles
  for each row execute function public.protect_profile_privileges();

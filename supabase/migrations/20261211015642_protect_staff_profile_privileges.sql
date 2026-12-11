create or replace function public.protect_profile_privileges()
returns trigger language plpgsql security invoker set search_path=public as $$
begin
  if auth.uid() is not null then
    if new.id is distinct from old.id then
      raise exception 'profile identity cannot be changed';
    end if;
    if auth.uid()=old.id and (
      new.role is distinct from old.role or new.is_active is distinct from old.is_active
    ) then
      raise exception 'staff cannot change their own role or account status';
    end if;
    if new.role is distinct from old.role or new.is_active is distinct from old.is_active then
      if not public.staff_has_role(array['super_admin']::public.staff_role[]) then
        if not public.staff_has_role(array['admin']::public.staff_role[])
          or old.role in ('super_admin','admin') or new.role in ('super_admin','admin') then
          raise exception 'not permitted to change this staff role or account status';
        end if;
      end if;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_protect_privileges on public.profiles;
create trigger profiles_protect_privileges before update on public.profiles
for each row execute function public.protect_profile_privileges();

drop policy if exists profiles_select_own_or_staff on public.profiles;
create policy profiles_select_own_or_staff on public.profiles
for select to authenticated using (id=(select auth.uid()) or public.is_active_staff());

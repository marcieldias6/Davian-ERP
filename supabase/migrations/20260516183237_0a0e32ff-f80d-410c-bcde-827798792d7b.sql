
-- Fix mutable search_path
create or replace function public.set_updated_at()
returns trigger language plpgsql
set search_path = public
as $$
begin new.updated_at = now(); return new; end;
$$;

-- Revoke execute from anon/authenticated; only triggers and definer-context callers need them
revoke execute on function public.is_company_member(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.has_company_role(uuid, uuid, public.app_role[]) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_new_company() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;

-- Re-grant to authenticated only the helpers used by RLS expressions
grant execute on function public.is_company_member(uuid, uuid) to authenticated;
grant execute on function public.has_company_role(uuid, uuid, public.app_role[]) to authenticated;

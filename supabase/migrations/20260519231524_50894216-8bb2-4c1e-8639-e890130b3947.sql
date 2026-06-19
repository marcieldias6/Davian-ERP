
revoke execute on function public.next_invoice_number(uuid, public.invoice_type, int) from public, anon, authenticated;
revoke execute on function public.on_invoice_issue() from public, anon, authenticated;

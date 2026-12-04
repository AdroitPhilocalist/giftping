-- GST proof is private and only application server code may write or read objects.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vendor-gst-certificates', 'vendor-gst-certificates', false, 2097152, array['application/pdf','image/jpeg','image/png'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

alter table public.vendor_private add column if not exists gst_certificate_path text;
comment on column public.vendor_private.gst_certificate_path is 'Private storage object path for the applicant GST certificate, never a public URL.';

-- Apply to new GST disclosures without invalidating older applications that predate this rule.
create function public.require_vendor_gst_certificate() returns trigger language plpgsql security definer set search_path = public, storage as $$
begin
  if nullif(trim(new.gstin), '') is not null
    and (tg_op = 'INSERT' or new.gstin is distinct from old.gstin or new.gst_certificate_path is distinct from old.gst_certificate_path)
    and (new.gst_certificate_path is null or new.gst_certificate_path not like new.vendor_id::text || '/%'
      or not exists (select 1 from storage.objects where bucket_id = 'vendor-gst-certificates' and name = new.gst_certificate_path))
  then raise exception 'GST_CERTIFICATE_REQUIRED'; end if;
  return new;
end $$;
create trigger vendor_private_require_gst_certificate before insert or update of gstin, gst_certificate_path on public.vendor_private
for each row execute function public.require_vendor_gst_certificate();

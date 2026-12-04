-- Private, self-declared licence information for vendor application review.
-- Existing applications stay null (not collected), not falsely marked as "no".
alter table public.vendor_private
  drop constraint if exists vendor_licence_status_valid,
  drop constraint if exists vendor_licence_details_length;

alter table public.vendor_private
  add column if not exists licence_status text,
  add column if not exists licence_details text;

alter table public.vendor_private
  add constraint vendor_licence_status_valid check (licence_status is null or licence_status in ('yes', 'no', 'unsure')),
  add constraint vendor_licence_details_length check (licence_details is null or char_length(licence_details) <= 1000);

comment on column public.vendor_private.licence_status is 'Applicant self-declaration; not a verification or determination of legal requirements.';
comment on column public.vendor_private.licence_details is 'Applicant-supplied licence names, numbers and relevant product details for manual review.';

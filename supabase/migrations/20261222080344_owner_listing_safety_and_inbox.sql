-- Apply in coordination with the new app release (old clients write directly).
begin;
alter table public.car_owner_applications
  add column if not exists owner_registration_id uuid references public.car_owner_applications(id),
  add column if not exists owner_approved_at timestamptz,
  add column if not exists owner_access_hash text,
  add column if not exists listing_car_id uuid unique references public.cars(id),
  add column if not exists transmission text,
  add column if not exists fuel_type text,
  add column if not exists seats integer,
  add column if not exists driver_arrangement text check (driver_arrangement in ('owner_driver','insured_other_driver')),
  add column if not exists insurer_name text,
  add column if not exists insurance_reference text,
  add column if not exists insurance_expiry date,
  add column if not exists insurance_policy_version text,
  add column if not exists insurance_accepted_at timestamptz,
  add column if not exists insurance_verified_at timestamptz,
  add column if not exists insurance_verification_note text;
create unique index if not exists car_owner_access_hash_idx on public.car_owner_applications(owner_access_hash) where owner_access_hash is not null;
create index if not exists car_owner_registration_idx on public.car_owner_applications(owner_registration_id);
-- Existing legacy plates may be duplicated. New submissions have a current acceptance date.
create unique index if not exists car_owner_new_plate_idx on public.car_owner_applications(upper(regexp_replace(plate_number,'\s+','','g')))
  where insurance_accepted_at is not null and status in ('new','under_review','approved');

alter table public.cars
  add column if not exists partner_driver_arrangement text check (partner_driver_arrangement in ('owner_driver','insured_other_driver')),
  add column if not exists partner_insurance_expiry date;

-- Server-authorised administrative mutations only. Owner contact/bank/insurance details
-- are never exposed to the public REST API.
alter table public.car_owner_applications enable row level security;
revoke all on public.car_owner_applications from anon, authenticated, public;
grant select,insert,update on public.car_owner_applications to service_role;
drop policy if exists "Allow authenticated read applications" on public.car_owner_applications;
drop policy if exists "Allow authenticated update applications" on public.car_owner_applications;
drop policy if exists "Allow public insert car owner applications" on public.car_owner_applications;
drop policy if exists "Allow public read applications" on public.car_owner_applications;

alter table public.cars enable row level security;
revoke insert,update,delete,truncate,references,trigger on public.cars from anon, authenticated, public;
grant select on public.cars to anon, authenticated;
grant select,insert,update on public.cars to service_role;
drop policy if exists "Allow public insert cars" on public.cars;
drop policy if exists "Allow public update cars" on public.cars;
drop policy if exists "Public can view cars" on public.cars;
create policy "Public can view eligible available cars" on public.cars for select to anon, authenticated
  using (status = 'available' and (partner_driver_arrangement is null or partner_insurance_expiry >= (now() at time zone 'Africa/Lagos')::date));

-- Vehicle review and hidden listing creation are atomic and idempotent.
create or replace function public.approve_partner_vehicle(p_application_id uuid,p_verification_note text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare a public.car_owner_applications%rowtype; new_car uuid;
begin
  select * into a from public.car_owner_applications where id=p_application_id for update;
  if not found then raise exception 'Application not found'; end if;
  if a.listing_car_id is not null then return a.listing_car_id; end if;
  if a.status not in ('new','under_review') then raise exception 'Application is not awaiting vehicle review'; end if;
  if not exists (select 1 from public.car_owner_applications o where o.id=coalesce(a.owner_registration_id,a.id) and o.owner_registration_id is null and o.owner_approved_at is not null) then
    raise exception 'Owner registration must be approved first';
  end if;
  if a.insurance_accepted_at is null or a.insurance_policy_version is distinct from '2026-12-v1'
     or a.agreement_accepted is distinct from true or a.insurance_expiry is null
     or a.insurance_expiry < (now() at time zone 'Africa/Lagos')::date
     or a.driver_arrangement is null or nullif(trim(a.insurer_name),'') is null or nullif(trim(a.insurance_reference),'') is null
     or a.lagos_daily_rate is null or a.lagos_daily_rate <= 0 or a.seats is null or a.transmission is null
     or length(coalesce(trim(p_verification_note),'')) < 10 then raise exception 'Valid insurance and recorded evidence review are required'; end if;
  insert into public.cars(name,brand,model,year,category,transmission,fuel_type,seats,daily_rate,deposit_amount,image_url,status,description,partner_driver_arrangement,partner_insurance_expiry)
  values(concat_ws(' ',a.car_brand,a.car_model,a.car_year),a.car_brand,a.car_model,a.car_year,coalesce(nullif(a.car_category,''),'Sedan'),a.transmission,a.fuel_type,a.seats,
    round(a.lagos_daily_rate / 0.85),0,'','hidden','Chauffeur-driven partner vehicle.',a.driver_arrangement,a.insurance_expiry)
  returning id into new_car;
  update public.car_owner_applications set status='approved',reviewed_at=now(),approved_at=now(),insurance_verified_at=now(),
    insurance_verification_note=trim(p_verification_note),listing_car_id=new_car where id=a.id;
  return new_car;
end;
$$;
revoke all on function public.approve_partner_vehicle(uuid,text) from public,anon,authenticated;
grant execute on function public.approve_partner_vehicle(uuid,text) to service_role;

-- Support conversations have no foreign key to a booking. Staff may explicitly
-- enter its last service date; do not infer bookings by name or phone.
alter table public.chat_conversations add column if not exists booking_end_date date;
-- Expiration is an admin inbox classification, not a financial status mutation.
-- Do not move any payment-bearing, agreed or ongoing request to Expired.
create or replace view public.admin_vehicle_hire_inbox with (security_invoker=true) as
select r.*, (
  r.status in ('requested','negotiating')
  and greatest(r.start_date,coalesce(r.end_date,r.start_date)) < (now() at time zone 'Africa/Lagos')::date
  and not exists(select 1 from public.vehicle_hire_payments p where p.vehicle_hire_request_id=r.id)
  and not exists(select 1 from public.vehicle_hire_bank_transfer_reports b where b.vehicle_hire_request_id=r.id)
) as inbox_expired
from public.vehicle_hire_requests r;
create or replace view public.admin_driver_hire_inbox with (security_invoker=true) as
select r.*, (
  r.status in ('requested','negotiating')
  and (case when r.service_frequency='one_time' then greatest(r.start_date,coalesce(r.end_date,r.start_date))
    else coalesce(r.recurring_end_date,r.end_date) end) < (now() at time zone 'Africa/Lagos')::date
  and not exists(select 1 from public.driver_hire_payments p where p.driver_hire_request_id=r.id)
  and not exists(select 1 from public.driver_hire_bank_transfer_reports b where b.driver_hire_request_id=r.id)
) is true as inbox_expired
from public.driver_hire_requests r;
create or replace view public.admin_vehicle_inbox_unread with (security_invoker=true) as
select m.id from public.vehicle_hire_messages m join public.admin_vehicle_hire_inbox r on r.id=m.vehicle_hire_request_id
where not r.inbox_expired and r.status not in ('completed','cancelled') and m.sender_role='customer' and m.owner_read_at is null;
create or replace view public.admin_support_inbox with (security_invoker=true) as
select c.*, (c.booking_end_date < (now() at time zone 'Africa/Lagos')::date) is true as inbox_expired
from public.chat_conversations c;
revoke all on public.admin_vehicle_hire_inbox,public.admin_driver_hire_inbox,public.admin_vehicle_inbox_unread,public.admin_support_inbox from anon,authenticated,public;
grant select on public.admin_vehicle_hire_inbox,public.admin_driver_hire_inbox,public.admin_vehicle_inbox_unread,public.admin_support_inbox to service_role;
commit;

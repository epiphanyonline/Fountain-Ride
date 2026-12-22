import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db = new PGlite()
await db.exec(`
create role anon; create role authenticated; create role service_role bypassrls;
create table cars(id uuid primary key default gen_random_uuid(),name text,brand text,model text,year int,category text,transmission text,fuel_type text,seats int,daily_rate numeric,deposit_amount numeric,image_url text,status text,description text);
create table car_owner_applications(id uuid primary key default gen_random_uuid(),owner_name text,car_brand text,car_model text,car_year int,car_category text,plate_number text,lagos_daily_rate numeric,agreement_accepted bool,status text,reviewed_at timestamptz,approved_at timestamptz);
create table vehicle_hire_requests(id uuid primary key default gen_random_uuid(),status text,start_date date,end_date date);
create table driver_hire_requests(id uuid primary key default gen_random_uuid(),status text,start_date date,end_date date,service_frequency text,recurring_end_date date);
create table vehicle_hire_payments(vehicle_hire_request_id uuid);
create table driver_hire_payments(driver_hire_request_id uuid);
create table vehicle_hire_bank_transfer_reports(vehicle_hire_request_id uuid);
create table driver_hire_bank_transfer_reports(driver_hire_request_id uuid);
create table vehicle_hire_messages(id uuid primary key default gen_random_uuid(),vehicle_hire_request_id uuid,sender_role text,owner_read_at timestamptz);
create table chat_conversations(id uuid primary key default gen_random_uuid(),status text);
grant select on all tables in schema public to service_role;
`)
await db.exec(fs.readFileSync(new URL('../supabase/migrations/20261222080344_owner_listing_safety_and_inbox.sql', import.meta.url),'utf8'))
let q=await db.query(`insert into car_owner_applications(owner_name,car_brand,car_model,car_year,plate_number,lagos_daily_rate,agreement_accepted,status,driver_arrangement,insurer_name,insurance_reference,insurance_expiry,insurance_policy_version,insurance_accepted_at,seats,transmission,fuel_type) values('test','Toyota','Camry',2015,'TEST123',85000,true,'new','owner_driver','Test insurer','TEST',current_date+7,'2026-12-v1',now(),4,'Automatic','Petrol') returning id`)
const id=q.rows[0].id
await assert.rejects(db.query('select approve_partner_vehicle($1,$2)',[id,'Verified documents']))
await db.query('update car_owner_applications set owner_approved_at=now() where id=$1',[id])
await assert.rejects(db.query('select approve_partner_vehicle($1,$2)',[id,'short']))
await db.query('update car_owner_applications set insurance_expiry=current_date-1 where id=$1',[id])
await assert.rejects(db.query('select approve_partner_vehicle($1,$2)',[id,'Verified documents']))
await db.query('update car_owner_applications set insurance_expiry=current_date+7 where id=$1',[id])
q=await db.query('select approve_partner_vehicle($1,$2) as id',[id,'Verified documents'])
const car=q.rows[0].id
q=await db.query('select status,daily_rate,partner_driver_arrangement from cars where id=$1',[car])
assert.deepEqual(q.rows[0],{status:'hidden',daily_rate:'100000',partner_driver_arrangement:'owner_driver'})
q=await db.query('select approve_partner_vehicle($1,$2) as id',[id,'Verified documents'])
assert.equal(q.rows[0].id,car)
await db.exec('set role anon')
q=await db.query('select count(*)::int as n from cars');assert.equal(q.rows[0].n,0)
await assert.rejects(db.query('select * from car_owner_applications'))
await assert.rejects(db.query('update cars set status=\'available\''))
await db.exec('reset role')
await db.query("update cars set status='available' where id=$1",[car])
await db.exec('set role anon')
q=await db.query('select count(*)::int as n from cars');assert.equal(q.rows[0].n,1)
await db.exec('reset role')
await db.query("update cars set partner_insurance_expiry=current_date-1 where id=$1",[car])
await db.exec('set role anon')
q=await db.query('select count(*)::int as n from cars');assert.equal(q.rows[0].n,0)
await db.exec('reset role')
await db.exec(`
insert into vehicle_hire_requests(status,start_date,end_date) values ('requested',current_date-2,null),('requested',current_date,null),('negotiating',current_date-2,current_date+1),('confirmed',current_date-2,null),('awaiting_payment',current_date-2,null);
insert into driver_hire_requests(status,start_date,service_frequency,recurring_end_date) values ('requested',current_date-2,'one_time',null),('requested',current_date-2,'recurring',null),('negotiating',current_date-2,'recurring',current_date+10),('negotiating',current_date-2,'recurring',current_date-1);
`)
q=await db.query('select count(*)::int as n from admin_vehicle_hire_inbox where inbox_expired');assert.equal(q.rows[0].n,1)
q=await db.query('select count(*)::int as n from admin_driver_hire_inbox where inbox_expired');assert.equal(q.rows[0].n,2)
await db.exec('insert into vehicle_hire_payments select id from admin_vehicle_hire_inbox where inbox_expired')
q=await db.query('select count(*)::int as n from admin_vehicle_hire_inbox where inbox_expired');assert.equal(q.rows[0].n,0)
console.log('Passed SQL migration, owner approval, expired insurance, atomic duplicate protection, public access controls, 15% fee, and inbox-date/payment safeguards')
await db.close()

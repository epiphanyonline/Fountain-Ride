import { NextResponse } from 'next/server'
import { isAdminSession } from '../../../../lib/server/adminSession'
import { getSupabaseAdmin } from '../../../../lib/server/supabaseAdmin'
import { createAccessToken, hashAccessToken } from '../../../../lib/server/accessTokens'

const reply = (data: unknown,status=200) => NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
export async function GET() {
  if (!(await isAdminSession())) return reply({error:'Admin authentication required.'},401)
  const {data,error}=await getSupabaseAdmin().from('car_owner_applications').select('id,owner_registration_id,owner_approved_at,listing_car_id,owner_name,phone,whatsapp,location,car_brand,car_model,car_year,car_category,plate_number,car_condition,availability,transmission,fuel_type,seats,lagos_daily_rate,airport_pickup_rate,lagos_to_abeokuta_rate,lagos_to_ado_ekiti_rate,lagos_to_akure_rate,lagos_to_ibadan_rate,lagos_to_ile_ife_rate,lagos_to_ondo_rate,lagos_to_osogbo_rate,overnight_allowance,bank_name,account_name,account_number,notes,agreement_accepted,status,created_at,driver_arrangement,insurer_name,insurance_reference,insurance_expiry,insurance_accepted_at,insurance_verified_at,insurance_verification_note').order('created_at',{ascending:false})
  if(error){console.error(error);return reply({error:'Unable to load applications.'},500)}
  return reply({applications:data})
}

export async function POST(request:Request) {
  if (!(await isAdminSession())) return reply({error:'Admin authentication required.'},401)
  try {
    const {id,action,note}=await request.json()
    if(typeof id!=='string')return reply({error:'Application required.'},400)
    const db=getSupabaseAdmin()
    if(action==='approve_owner'){
      const code=createAccessToken()
      const {data,error}=await db.from('car_owner_applications').update({owner_approved_at:new Date().toISOString(),owner_access_hash:hashAccessToken(code)})
        .eq('id',id).is('owner_registration_id',null).select('id').maybeSingle()
      if(error)throw error
      if(!data)return reply({error:'Only the original registration can receive an owner code.'},400)
      return reply({code})
    }
    if(action==='approve_vehicle'){
      if(typeof note!=='string'||note.trim().length<10||note.length>2000)return reply({error:'Record the insurance and driver evidence you verified.'},400)
      const {data,error}=await db.rpc('approve_partner_vehicle',{p_application_id:id,p_verification_note:note})
      if(error){console.error(error);return reply({error:'Approval blocked: confirm the owner is approved, insurance declaration is current and vehicle details are complete.'},409)}
      return reply({carId:data})
    }
    if(action==='under_review'||action==='rejected'){
      const {data,error}=await db.from('car_owner_applications').update({status:action,reviewed_at:new Date().toISOString()}).eq('id',id).in('status',['new','under_review']).select('id').maybeSingle()
      if(error)throw error
      if(!data)return reply({error:'This vehicle is no longer awaiting review.'},409)
      return reply({ok:true})
    }
    return reply({error:'Unknown action.'},400)
  }catch(e){console.error('Owner review failed',e);return reply({error:'Unable to complete the review.'},500)}
}

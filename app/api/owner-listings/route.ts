import { NextResponse } from 'next/server'
import { getSupabaseAdmin } from '../../../lib/server/supabaseAdmin'
import { approvedOwner, vehicleSubmission } from '../../../lib/server/ownerListings'

const headers = { 'Cache-Control': 'private, no-store' }
const reply = (data: unknown, status=200) => NextResponse.json(data,{status,headers})

export async function GET(request: Request) {
  try {
    const owner = await approvedOwner(request.headers.get('x-owner-code'))
    if (!owner) return reply({error:'Approved owner access code required.'},401)
    const {data,error} = await getSupabaseAdmin().from('car_owner_applications')
      .select('id,car_brand,car_model,plate_number,availability,status,insurance_expiry,listing_car_id,created_at')
      .or(`id.eq.${owner.id},owner_registration_id.eq.${owner.id}`).order('created_at',{ascending:false})
    if (error) throw error
    const ids=(data||[]).map(row=>row.listing_car_id).filter(Boolean)
    const cars = ids.length ? await getSupabaseAdmin().from('cars').select('id,status').in('id',ids) : {data:[],error:null}
    if(cars.error)throw cars.error
    const statuses=new Map((cars.data||[]).map(car=>[car.id,car.status]))
    return reply({ownerName:owner.owner_name,listings:(data||[]).map(row=>({...row,listing_status:statuses.get(row.listing_car_id)||null}))})
  } catch(e) { console.error('Owner listings lookup failed', e); return reply({error:'Unable to load listings.'},500) }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    if (!body || typeof body !== 'object' || Array.isArray(body)) return reply({error:'Invalid submission.'},400)
    const code = request.headers.get('x-owner-code')
    const owner = code ? await approvedOwner(code) : null
    if (code && !owner) return reply({error:'Approved owner access code required.'},401)
    const vehicle = vehicleSubmission(body)
    if (!vehicle) return reply({error:'Complete the vehicle details, valid insurance information and both agreements.'},400)
    const identity = Object.fromEntries(['owner_name','phone','whatsapp','location','bank_name','account_name','account_number'].map(k=>[k,typeof body[k]==='string'?body[k].trim().slice(0,200):'']))
    if (!owner && (!identity.owner_name || !identity.phone || !identity.location)) return reply({error:'Owner name, phone and location are required.'},400)
    const {error} = await getSupabaseAdmin().from('car_owner_applications').insert({
      ...(owner ? {owner_name:owner.owner_name,phone:owner.phone,whatsapp:owner.whatsapp,location:owner.location,bank_name:owner.bank_name,account_name:owner.account_name,account_number:owner.account_number,owner_registration_id:owner.id} : identity),
      ...vehicle,
    })
    if (error) {
      if(error.code==='23505')return reply({error:'A vehicle with this registration is already awaiting review or approved.'},409)
      throw error
    }
    return reply({ok:true},201)
  } catch(e) { console.error('Owner listing submission failed',e); return reply({error:'Unable to submit listing.'},500) }
}

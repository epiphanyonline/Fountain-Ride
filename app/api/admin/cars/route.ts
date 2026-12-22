import { NextResponse } from 'next/server'
import { getSupabaseAdmin } from '../../../../lib/server/supabaseAdmin'
import { isAdminSession } from '../../../../lib/server/adminSession'
import { nigeriaDate } from '../../../../lib/ownerInsurance'

const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
export async function GET(){
  if(!(await isAdminSession()))return reply({error:'Admin authentication required.'},401)
  const {data,error}=await getSupabaseAdmin().from('cars').select('*').order('created_at',{ascending:false})
  return error?reply({error:'Cannot load cars.'},500):reply({data})
}
const allowed=['name','brand','model','year','category','transmission','fuel_type','seats','daily_rate','deposit_amount','image_url','image_urls','status','description']
function clean(body:Record<string,unknown>){return Object.fromEntries(allowed.filter(k=>Object.hasOwn(body,k)).map(k=>[k,body[k]]))}
export async function POST(request:Request){
  if(!(await isAdminSession()))return reply({error:'Admin authentication required.'},401)
  try{
    const body=clean(await request.json())
    if(!body.name||!Number.isFinite(Number(body.daily_rate))||Number(body.daily_rate)<=0)return reply({error:'Name and positive daily rate required.'},400)
    const {error}=await getSupabaseAdmin().from('cars').insert(body)
    return error?reply({error:'Cannot add car.'},500):reply({ok:true})
  }catch{return reply({error:'Invalid car details.'},400)}
}
export async function PATCH(request:Request){
  if(!(await isAdminSession()))return reply({error:'Admin authentication required.'},401)
  try{
    const {id,...body}=await request.json()
    const change=clean(body)
    if(typeof id!=='string'||!Object.keys(change).length)return reply({error:'Car and change required.'},400)
    if('daily_rate' in change&&(!Number.isFinite(Number(change.daily_rate))||Number(change.daily_rate)<=0))return reply({error:'Positive daily rate required.'},400)
    const db=getSupabaseAdmin()
    if(change.status==='available'){
      const {data,error}=await db.from('cars').select('partner_driver_arrangement,partner_insurance_expiry,image_url,image_urls').eq('id',id).single()
      if(error)return reply({error:'Car not found.'},404)
      if(data.partner_driver_arrangement&&(!data.partner_insurance_expiry||data.partner_insurance_expiry<nigeriaDate()||(!data.image_url&&!data.image_urls?.length)))return reply({error:'Partner car needs current verified insurance and a photo before publication.'},409)
    }
    const {error}=await db.from('cars').update(change).eq('id',id)
    return error?reply({error:'Cannot update car.'},500):reply({ok:true})
  }catch{return reply({error:'Invalid car details.'},400)}
}

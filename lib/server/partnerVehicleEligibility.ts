import 'server-only'
import { getSupabaseAdmin } from './supabaseAdmin'
import { nigeriaDate } from '../ownerInsurance'

/** Recheck the actual trip dates with currently recorded insurance before a quote or acceptance. */
export async function vehicleRequestEligibility(id:string) {
  const db=getSupabaseAdmin()
  const {data:req,error}=await db.from('admin_vehicle_hire_inbox').select('car_id,start_date,end_date,inbox_expired').eq('id',id).single()
  if(error)throw error
  if(req.inbox_expired)return 'The requested dates have passed. Ask the customer to submit a new request.'
  const {data:car,error:carError}=await db.from('cars').select('status,partner_driver_arrangement,partner_insurance_expiry').eq('id',req.car_id).single()
  if(carError)throw carError
  if(car.partner_driver_arrangement && (car.status!=='available'||!car.partner_insurance_expiry||car.partner_insurance_expiry<nigeriaDate()||
    car.partner_insurance_expiry<(req.end_date||req.start_date)))return 'The partner vehicle is not available with verified insurance for the entire journey.'
  return null
}

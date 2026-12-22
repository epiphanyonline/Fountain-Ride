import 'server-only'
import { getSupabaseAdmin } from './supabaseAdmin'
import { hashAccessToken } from './accessTokens'
import { OWNER_POLICY_VERSION, nigeriaDate, validCalendarDate } from '../ownerInsurance'

export async function approvedOwner(code: unknown) {
  if (typeof code !== 'string' || !/^[\w-]{43}$/.test(code)) return null
  const { data, error } = await getSupabaseAdmin().from('car_owner_applications')
    .select('id,owner_name,phone,whatsapp,location,bank_name,account_name,account_number')
    .eq('owner_access_hash', hashAccessToken(code)).is('owner_registration_id', null)
    .not('owner_approved_at', 'is', null).maybeSingle()
  if (error) throw error
  return data
}
const textFields = ['car_brand','car_model','car_category','plate_number','car_condition','availability','notes','transmission','fuel_type','insurer_name','insurance_reference','driver_arrangement'] as const
const numberFields = ['car_year','seats','lagos_daily_rate','airport_pickup_rate','lagos_to_abeokuta_rate','lagos_to_ado_ekiti_rate','lagos_to_akure_rate','lagos_to_ibadan_rate','lagos_to_ile_ife_rate','lagos_to_ondo_rate','lagos_to_osogbo_rate','overnight_allowance'] as const
export function vehicleSubmission(body: Record<string, unknown>) {
  const read = (key: string) => typeof body[key] === 'string' ? body[key].trim().slice(0, 2000) : ''
  const fields = Object.fromEntries(textFields.map(k => [k, read(k)]))
  const numbers = Object.fromEntries(numberFields.map(k => [k, body[k] === '' || body[k] == null ? null : Number(body[k])]))
  const expiry = body.insurance_expiry
  if (!fields.car_brand || !fields.car_model || !fields.plate_number || !['Automatic','Manual'].includes(fields.transmission) || !fields.fuel_type ||
    !['weekdays','weekends','selected_days','full_time'].includes(fields.availability) ||
    !['owner_driver','insured_other_driver'].includes(fields.driver_arrangement) ||
    !fields.insurer_name || !fields.insurance_reference || !validCalendarDate(expiry) || expiry < nigeriaDate() ||
    body.agreement_accepted !== true || body.insurance_accepted !== true ||
    Object.values(numbers).some(v => v !== null && (!Number.isFinite(v) || v < 0)) ||
    !numbers.lagos_daily_rate || !numbers.seats || !Number.isInteger(numbers.seats) || numbers.seats > 100 ||
    !numbers.car_year || !Number.isInteger(numbers.car_year) || numbers.car_year < 1900 || numbers.car_year > new Date().getFullYear()+1) return null
  return {...fields,...numbers,plate_number:fields.plate_number.toUpperCase().replace(/\s+/g,''),insurance_expiry:expiry,agreement_accepted:true,insurance_policy_version:OWNER_POLICY_VERSION,insurance_accepted_at:new Date().toISOString(),status:'new'}
}

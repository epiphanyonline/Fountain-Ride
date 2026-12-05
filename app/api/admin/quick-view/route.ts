import { NextResponse } from 'next/server'
import { isAdminSession } from '../../../../lib/server/adminSession'
import { getSupabaseAdmin } from '../../../../lib/server/supabaseAdmin'

export const dynamic = 'force-dynamic'
const headers = { 'Cache-Control': 'private, no-store' }

export async function GET() {
  if (!(await isAdminSession())) return NextResponse.json({error:'Admin authentication required.'}, {status:401, headers})
  try {
    const db = getSupabaseAdmin()
    const [v, vp, d, dp, c, cu, vu] = await Promise.all([
      db.from('vehicle_hire_requests').select('id, booking_ref, customer_name, status, created_at', {count:'exact'}).order('created_at',{ascending:false}).limit(5),
      db.from('vehicle_hire_requests').select('id',{count:'exact',head:true}).in('status',['requested','negotiating']),
      db.from('driver_hire_requests').select('id, booking_ref, customer_name, status, created_at', {count:'exact'}).order('created_at',{ascending:false}).limit(5),
      db.from('driver_hire_requests').select('id',{count:'exact',head:true}).in('status',['requested','negotiating']),
      db.from('chat_conversations').select('id, customer_name, status, last_message, unread_admin_count, updated_at, created_at').order('updated_at',{ascending:false,nullsFirst:false}).limit(5),
      db.from('chat_conversations').select('id',{count:'exact',head:true}).gt('unread_admin_count',0),
      db.from('vehicle_hire_messages').select('id',{count:'exact',head:true}).eq('sender_role','customer').is('owner_read_at',null),
    ])
    const results = [v,vp,d,dp,c,cu,vu]
    for (const result of results) if (result.error) console.error('Admin quick view query failed:',result.error.message)
    return NextResponse.json({
      vehicle:{total:v.error?null:v.count,pending:vp.error?null:vp.count,recent:v.error?null:v.data},
      driver:{total:d.error?null:d.count,pending:dp.error?null:dp.count,recent:d.error?null:d.data},
      inbox:{unread:cu.error?null:cu.count,vehicleUnread:vu.error?null:vu.count,recent:c.error?null:c.data},
      partial:results.some(r=>Boolean(r.error)),updatedAt:new Date().toISOString()
    },{headers})
  } catch(error) {
    console.error('Admin quick view failed:',error)
    return NextResponse.json({error:'Unable to load quick view.'},{status:500,headers})
  }
}

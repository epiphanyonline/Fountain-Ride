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
      db.from('admin_vehicle_hire_inbox').select('id, booking_ref, customer_name, status, created_at', {count:'exact'}).eq('inbox_expired',false).not('status','in','(completed,cancelled)').order('created_at',{ascending:false}).limit(5),
      db.from('admin_vehicle_hire_inbox').select('id',{count:'exact',head:true}).eq('inbox_expired',false).in('status',['requested','negotiating']),
      db.from('admin_driver_hire_inbox').select('id, booking_ref, customer_name, status, created_at', {count:'exact'}).eq('inbox_expired',false).not('status','in','(completed,cancelled)').order('created_at',{ascending:false}).limit(5),
      db.from('admin_driver_hire_inbox').select('id',{count:'exact',head:true}).eq('inbox_expired',false).in('status',['requested','negotiating']),
      db.from('admin_support_inbox').select('id, customer_name, status, last_message, unread_admin_count, updated_at, created_at').eq('inbox_expired',false).or('status.is.null,status.neq.closed').order('updated_at',{ascending:false,nullsFirst:false}).limit(5),
      db.from('admin_support_inbox').select('id',{count:'exact',head:true}).eq('inbox_expired',false).or('status.is.null,status.neq.closed').gt('unread_admin_count',0),
      db.from('admin_vehicle_inbox_unread').select('id',{count:'exact',head:true}),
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

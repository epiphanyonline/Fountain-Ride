'use client'
import { useCallback,useEffect,useRef,useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

type HireRow={id:string;booking_ref:string;customer_name:string|null;status:string|null;created_at:string}
type ChatRow={id:string;customer_name:string|null;status:string|null;last_message:string|null;unread_admin_count:number|null;updated_at:string|null;created_at:string}
type Hire={total:number|null;pending:number|null;recent:HireRow[]|null}
type Snapshot={vehicle:Hire;driver:Hire;inbox:{unread:number|null;vehicleUnread:number|null;recent:ChatRow[]|null};updatedAt:string;partial:boolean}
const date=(v:string)=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Africa/Lagos'}).format(new Date(v))
const status=(v:string|null)=>(v||'unknown').replaceAll('_',' ')
function Metric({label,value}:{label:string;value?:number|null}) {
  return <div className="rounded-xl bg-purple-50 p-3"><p className="text-xs font-semibold text-gray-600">{label}</p><p className="mt-1 text-2xl font-black text-purple-800">{value??'—'}</p></div>
}
function Panel({title,href,data,vehicle=false}:{title:string;href:string;data?:Hire;vehicle?:boolean}) {
  return <section className="rounded-2xl border bg-white p-4 shadow-sm">
    <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-black">{title}</h2><Link href={href} className="rounded-xl bg-purple-700 px-3 py-2 text-sm font-bold text-white">Open</Link></div>
    <div className="mt-4 grid grid-cols-2 gap-2"><Metric label="Current requests" value={data?.total}/><Metric label="Requested / negotiating" value={data?.pending}/></div>
    <h3 className="mt-5 text-sm font-bold text-gray-600">Latest current requests</h3>
    {data?.recent==null?<p className="py-3 text-sm text-gray-500">Request list unavailable.</p>:data.recent.length===0?<p className="py-3 text-sm text-gray-500">No requests yet.</p>:<div className="divide-y">{data.recent.map(row=><Link key={row.id} href={vehicle?href+'/'+encodeURIComponent(row.id):href} className="block py-3 hover:text-purple-700">
      <div className="flex items-start justify-between gap-2"><p className="break-words text-sm font-bold">{row.booking_ref}</p><span className="rounded-lg bg-purple-50 px-2 py-1 text-xs font-semibold capitalize text-purple-800">{status(row.status)}</span></div>
      <p className="mt-1 break-words text-sm text-gray-600">{row.customer_name||'Customer'} · {date(row.created_at)}</p>
    </Link>)}</div>}
  </section>
}
export default function QuickView(){
  const router=useRouter()
  const [data,setData]=useState<Snapshot|null>(null)
  const [error,setError]=useState('')
  const [loading,setLoading]=useState(true)
  const busy=useRef(false)
  const load=useCallback(async()=>{
    if(busy.current)return
    busy.current=true;setLoading(true)
    try{
      const r=await fetch('/api/admin/quick-view',{cache:'no-store',credentials:'same-origin'})
      if(r.status===401){setData(null);router.replace('/admin/login?next=/admin/quick-view');return}
      if(!r.ok)throw new Error('Refresh failed')
      setData(await r.json());setError('')
    }catch{setError('Unable to refresh. Previously loaded information may be out of date.')}
    finally{busy.current=false;setLoading(false)}
  },[router])
  useEffect(()=>{
    void load()
    const refresh=()=>{if(document.visibilityState==='visible')void load()}
    const timer=window.setInterval(refresh,30000)
    document.addEventListener('visibilitychange',refresh)
    return()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',refresh)}
  },[load])
  return <main className="min-h-screen bg-[#f7f4fb] px-4 py-6"><div className="mx-auto max-w-6xl space-y-4">
    <div className="flex items-center justify-between gap-3"><Link href="/admin" className="text-sm font-bold text-purple-700">← Full admin dashboard</Link><button type="button" disabled={loading} onClick={()=>void load()} className="rounded-xl border bg-white px-4 py-2 text-sm font-bold text-purple-700 disabled:opacity-50">{loading?'Refreshing…':'Refresh'}</button></div>
    <header className="rounded-2xl bg-purple-800 p-5 text-white"><p className="text-xs font-bold uppercase tracking-wide text-purple-100">Fountain Ride Admin</p><h1 className="mt-1 text-3xl font-black">Bookings &amp; Enquiries</h1><p className="mt-2 text-sm text-purple-100">Quick view · Refreshes every 30 seconds while open.</p><p className="mt-2 text-xs text-purple-100" aria-live="polite">{data?'Last checked: '+date(data.updatedAt)+' (Nigeria time)':'Loading activity…'}</p></header>
    {(error||data?.partial)&&<p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{error||'Some information could not be loaded. A dash means unavailable, not zero.'}</p>}
    {!data&&loading?<p className="rounded-xl bg-white p-5 text-gray-600">Loading bookings and enquiries…</p>:<div className="grid items-start gap-4 lg:grid-cols-3">
      <Panel title="Vehicle Hire" href="/admin/vehicle-hire" data={data?.vehicle} vehicle/>
      <Panel title="Driver Hire" href="/admin/driver-hire" data={data?.driver}/>
      <section className="rounded-2xl border bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-black">Customer Inbox</h2><Link href="/admin/chat" className="rounded-xl bg-purple-700 px-3 py-2 text-sm font-bold text-white">Open inbox</Link></div>
        <div className="mt-4 grid grid-cols-2 gap-2"><Metric label="Unread support chats" value={data?.inbox.unread}/><Link href="/admin/vehicle-hire"><Metric label="Unread vehicle messages" value={data?.inbox.vehicleUnread}/></Link></div>
        <h3 className="mt-5 text-sm font-bold text-gray-600">Latest current support enquiries</h3>
        {data?.inbox.recent==null?<p className="py-3 text-sm text-gray-500">Inbox unavailable.</p>:data.inbox.recent.length===0?<p className="py-3 text-sm text-gray-500">No enquiries yet.</p>:<div className="divide-y">{data.inbox.recent.map(row=><Link href="/admin/chat" key={row.id} className="block py-3 hover:text-purple-700">
          <div className="flex items-center justify-between gap-2"><p className="break-words text-sm font-bold">{row.customer_name||'Customer'}</p>{(row.unread_admin_count||0)>0&&<span className="rounded-full bg-red-600 px-2 py-1 text-xs font-bold text-white">{row.unread_admin_count} unread</span>}</div><p className="mt-1 line-clamp-2 break-words text-sm text-gray-600">{row.last_message||'No message yet'}</p><p className="mt-1 text-xs text-gray-500">{date(row.updated_at||row.created_at)} · {status(row.status)}</p>
        </Link>)}</div>}
      </section>
    </div>}
    <p className="text-xs text-gray-500">Latest five current entries per section. Expired enquiries and closed history remain available on the full operations pages. Unread vehicle messages follow existing owner-read status. Open the full operations pages to manage bookings and reply.</p>
  </div></main>
}

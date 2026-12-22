'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { nigeriaDate } from '../../../lib/ownerInsurance'
import AdminGuard from '../../components/AdminGuard'

export default function CarOwnerApplicationsPage() {
  const [applications, setApplications] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [busy,setBusy]=useState(false)
  const [code,setCode]=useState('')
  const [verificationNotes,setVerificationNotes]=useState<Record<string,string>>({})
  const [confirmed,setConfirmed]=useState<Record<string,boolean>>({})

  useEffect(() => {
    fetchApplications()
  }, [])

  async function fetchApplications() {
    setLoading(true)

    try {
      const r=await fetch('/api/admin/owner-listings',{cache:'no-store'})
      const data=await r.json()
      if(!r.ok)throw new Error(data.error)
      setApplications(data.applications||[])
    } catch(e) {alert(e instanceof Error?e.message:'Unable to load applications.')}
    finally {setLoading(false)}
  }

  async function review(id:string,action:string,note?:string) {
    if(busy)return
    setBusy(true);setCode('')
    try {
      const r=await fetch('/api/admin/owner-listings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,action,note})})
      const data=await r.json()
      if(!r.ok)throw new Error(data.error)
      if(data.code)setCode(data.code)
      if(data.carId)alert('Vehicle approved. A hidden listing was created. Add photos and publish in Manage Cars.')
      await fetchApplications()
    } catch(e){alert(e instanceof Error?e.message:'Review failed.')} finally {setBusy(false)}
  }

  function addMargin(value: number | null) {
    if (!value) return '—'
    return `₦${Math.round(Number(value) / 0.85).toLocaleString()}`
  }

  function formatNaira(value: number | null) {
    if (!value) return '—'
    return `₦${Number(value).toLocaleString()}`
  }

  if (loading) {
    return (
      <AdminGuard>
        <main className="min-h-screen bg-[#f7f4fb] px-4 py-8">
          <div className="max-w-7xl mx-auto">
            <div className="bg-white rounded-3xl p-8 border shadow-sm">
              Loading applications...
            </div>
          </div>
        </main>
      </AdminGuard>
    )
  }

  return (
    <AdminGuard>
      <main className="min-h-screen bg-[#f7f4fb] px-4 py-8">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8">
            <p className="text-sm font-bold text-purple-700">
              Fountain Ride Admin
            </p>

            <h1 className="text-3xl md:text-5xl font-black mt-2">
              Car Owner Applications
            </h1>

            <p className="text-gray-600 mt-3">
              Approve owner registration separately from vehicle insurance checks. Approved owners can submit more vehicles using a private access code.
            </p>
          </div>

          {code&&<div className="mb-5 rounded-2xl border border-purple-200 bg-purple-50 p-5">
            <h2 className="font-black">Private owner access code</h2>
            <p className="mt-2 text-sm">Copy this code and share privately with the verified owner together with the /list-your-car link. It is shown only now; generating a replacement revokes the old code.</p>
            <input readOnly value={code} aria-label="Private owner access code" className="mt-3 w-full rounded-xl border bg-white p-3 font-mono"/>
            <button onClick={()=>navigator.clipboard.writeText(code).catch(()=>alert('Please copy the code manually.'))} className="mt-3 rounded-xl bg-purple-700 px-4 py-2 font-bold text-white">Copy code</button>
          </div>}
          <Link href="/admin/cars" className="mb-4 inline-block font-bold text-purple-700">Manage approved fleet listings →</Link>
          {applications.length === 0 && (
            <div className="bg-white rounded-3xl p-8 border shadow-sm text-center">
              <h2 className="text-2xl font-black">No applications yet</h2>

              <p className="text-gray-500 mt-2">
                Submitted owner applications will appear here.
              </p>
            </div>
          )}

          <div className="grid gap-6">
            {applications.map((app) => (
              <div
                key={app.id}
                className="bg-white rounded-[2rem] border shadow-sm p-6"
              >
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                  <div>
                    <span className="inline-flex px-3 py-1 rounded-full bg-purple-100 text-purple-700 text-xs font-bold uppercase">
                      {app.status || 'new'}
                    </span>

                    <h2 className="text-2xl font-black mt-3">
                      {app.car_brand} {app.car_model} {app.car_year || ''}
                    </h2>

                    <p className="text-gray-500 mt-1">
                      {app.car_category || 'Vehicle'} •{' '}
                      {app.car_condition || 'Condition not stated'}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {!app.owner_registration_id&&<button disabled={busy} onClick={()=>{if(confirm(app.owner_approved_at?'Replace the existing owner access code?':'Confirm that you have verified the owner identity and ownership details?'))void review(app.id,'approve_owner')}} className="rounded-xl bg-purple-700 px-4 py-2 font-bold text-white disabled:opacity-50">{app.owner_approved_at?'Replace owner access code':'Approve owner & issue code'}</button>}
                    {['new','under_review'].includes(app.status)&&<>
                      <button disabled={busy} onClick={()=>review(app.id,'under_review')} className="rounded-xl bg-amber-500 px-4 py-2 font-bold text-white">Review</button>
                      <button disabled={busy} onClick={()=>review(app.id,'rejected')} className="rounded-xl bg-red-600 px-4 py-2 font-bold text-white">Reject vehicle</button>
                    </>}
                  </div>
                </div>

                <div className="grid md:grid-cols-3 gap-4 mt-6">
                  <Info title="Owner" value={app.owner_name || '—'} />
                  <Info title="Phone" value={app.phone || '—'} />
                  <Info title="WhatsApp" value={app.whatsapp || '—'} />
                  <Info title="Location" value={app.location || '—'} />
                  <Info title="Plate Number" value={app.plate_number || '—'} />
                  <Info title="Availability" value={app.availability || '—'} />
                </div>

                <div className="mt-5 rounded-2xl border bg-purple-50 p-5">
                  <h3 className="font-black">Insurance and driver review</h3>
                  <p className="mt-2 text-sm">Owner registration: {app.owner_approved_at||applications.some(o=>o.id===app.owner_registration_id&&o.owner_approved_at)?'Approved':'Awaiting approval'}</p>
                  <div className="mt-3 grid gap-3 md:grid-cols-3">
                    <Info title="Driver arrangement" value={app.driver_arrangement==='owner_driver'?'Verified owner to drive':app.driver_arrangement==='insured_other_driver'?'Other insured driver':'Not declared'}/>
                    <Info title="Insurance provider" value={app.insurer_name||'Not supplied'}/>
                    <Info title="Policy reference" value={app.insurance_reference||'Not supplied'}/>
                    <Info title="Insurance expiry" value={app.insurance_expiry||'Not supplied'}/>
                    <Info title="Insurance requirements accepted" value={app.insurance_accepted_at?'Yes':'No'}/>
                    <Info title="Evidence verified" value={app.insurance_verified_at?'Yes':'Awaiting verification'}/>
                  </div>
                  {app.insurance_verification_note&&<p className="mt-3 text-sm">{app.insurance_verification_note}</p>}
                  {['new','under_review'].includes(app.status)&&<>
                    <label className="mt-4 flex items-start gap-3 text-sm"><input type="checkbox" checked={!!confirmed[app.id]} onChange={e=>setConfirmed(prev=>({...prev,[app.id]:e.target.checked}))}/> I have checked the actual insurer certificate/confirmation, paid hire and passenger cover, authorised driver, licence, ownership and roadworthiness.</label>
                    <textarea aria-label="Evidence verification notes" placeholder="Record who verified what, insurance restrictions and driver checks (do not include unnecessary personal data)" className="mt-3 w-full rounded-xl border bg-white p-3 text-sm" value={verificationNotes[app.id]||''} onChange={e=>setVerificationNotes(prev=>({...prev,[app.id]:e.target.value}))}/>
                    <button disabled={busy||!confirmed[app.id]||!(verificationNotes[app.id]||'').trim().match(/.{10,}/)||!app.insurance_accepted_at||!app.insurance_expiry||app.insurance_expiry<nigeriaDate()||!(app.owner_approved_at||applications.some(o=>o.id===app.owner_registration_id&&o.owner_approved_at))} onClick={()=>review(app.id,'approve_vehicle',verificationNotes[app.id])} className="mt-3 rounded-xl bg-green-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-40">Verify insurance &amp; create hidden listing</button>
                  </>}
                  {app.listing_car_id&&<p className="mt-2 text-sm font-bold text-green-800">Listing created; manage photos and publication in Fleet Management.</p>}
                  {app.status==='approved'&&!app.listing_car_id&&<p className="mt-2 text-sm text-amber-900">Legacy approval: manually reconcile the existing vehicle with insurance evidence. Do not create a duplicate listing.</p>}
                </div>
                <div className="mt-6">
                  <h3 className="font-black text-lg mb-3">
                    Route pricing and 15% platform fee preview
                  </h3>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm border rounded-2xl overflow-hidden">
                      <thead className="bg-gray-100 text-left">
                        <tr>
                          <th className="p-3">Route</th>
                          <th className="p-3">Owner Price</th>
                          <th className="p-3">Guide public price</th>
                        </tr>
                      </thead>

                      <tbody>
                        <PriceRow
                          route="Lagos Daily Hire"
                          value={app.lagos_daily_rate}
                          addMargin={addMargin}
                          formatNaira={formatNaira}
                        />
                        <PriceRow
                          route="Airport Pickup"
                          value={app.airport_pickup_rate}
                          addMargin={addMargin}
                          formatNaira={formatNaira}
                        />
                        <PriceRow
                          route="Lagos → Abeokuta"
                          value={app.lagos_to_abeokuta_rate}
                          addMargin={addMargin}
                          formatNaira={formatNaira}
                        />
                        <PriceRow
                          route="Lagos → Ado-Ekiti"
                          value={app.lagos_to_ado_ekiti_rate}
                          addMargin={addMargin}
                          formatNaira={formatNaira}
                        />
                        <PriceRow
                          route="Lagos → Akure"
                          value={app.lagos_to_akure_rate}
                          addMargin={addMargin}
                          formatNaira={formatNaira}
                        />
                        <PriceRow
                          route="Lagos → Ibadan"
                          value={app.lagos_to_ibadan_rate}
                          addMargin={addMargin}
                          formatNaira={formatNaira}
                        />
                        <PriceRow
                          route="Lagos → Ile-Ife"
                          value={app.lagos_to_ile_ife_rate}
                          addMargin={addMargin}
                          formatNaira={formatNaira}
                        />
                        <PriceRow
                          route="Lagos → Ondo"
                          value={app.lagos_to_ondo_rate}
                          addMargin={addMargin}
                          formatNaira={formatNaira}
                        />
                        <PriceRow
                          route="Lagos → Osogbo"
                          value={app.lagos_to_osogbo_rate}
                          addMargin={addMargin}
                          formatNaira={formatNaira}
                        />
                        <PriceRow
                          route="Overnight Allowance"
                          value={app.overnight_allowance}
                          addMargin={addMargin}
                          formatNaira={formatNaira}
                        />
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="grid md:grid-cols-3 gap-4 mt-6">
                  <Info title="Bank Name" value={app.bank_name || '—'} />
                  <Info title="Account Name" value={app.account_name || '—'} />
                  <Info title="Account Number" value={app.account_number || '—'} />
                </div>

                <div className="mt-6 bg-[#f7f4fb] rounded-2xl p-4">
                  <p className="font-bold">Agreement accepted</p>
                  <p className="text-sm text-gray-600 mt-1">
                    {app.agreement_accepted ? 'Yes' : 'No'}
                  </p>
                </div>

                {app.notes && (
                  <div className="mt-4 bg-gray-50 rounded-2xl p-4">
                    <p className="font-bold">Owner Notes</p>
                    <p className="text-sm text-gray-600 mt-1">{app.notes}</p>
                  </div>
                )}

                <p className="text-xs text-gray-400 mt-5">
                  Submitted: {new Date(app.created_at).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      </main>
    </AdminGuard>
  )
}

function Info({ title, value }: { title: string; value: string }) {
  return (
    <div className="bg-gray-50 rounded-2xl p-4">
      <p className="text-xs text-gray-500">{title}</p>
      <p className="font-bold mt-1">{value}</p>
    </div>
  )
}

function PriceRow({
  route,
  value,
  formatNaira,
  addMargin,
}: {
  route: string
  value: number | null
  formatNaira: (value: number | null) => string
  addMargin: (value: number | null) => string
}) {
  return (
    <tr className="border-t">
      <td className="p-3 font-semibold">{route}</td>
      <td className="p-3">{formatNaira(value)}</td>
      <td className="p-3 font-bold text-purple-700">{addMargin(value)}</td>
    </tr>
  )
}
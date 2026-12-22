'use client'

import { useState } from 'react'
import { nigeriaDate } from '../../lib/ownerInsurance'
import Link from 'next/link'

export default function ListYourCarPage() {
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState(false)
  const [accessCode, setAccessCode] = useState('')
  const [ownerCode, setOwnerCode] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [listings, setListings] = useState<{id:string;car_brand:string;car_model:string;plate_number:string;status:string;insurance_expiry:string|null;listing_car_id:string|null;listing_status:string|null}[]>([])
  const [message, setMessage] = useState('')
  async function loadOwner(code: string) {
    setMessage('')
    try {
      const response=await fetch('/api/owner-listings',{headers:{'x-owner-code':code},cache:'no-store'})
      const data=await response.json()
      if(!response.ok)throw new Error(data.error)
      setOwnerCode(code);setOwnerName(data.ownerName);setListings(data.listings)
    }catch(e){setMessage(e instanceof Error?e.message:'Unable to sign in.')}
  }

  const [form, setForm] = useState({
    owner_name: '',
    phone: '',
    whatsapp: '',
    location: '',
    car_brand: '',
    car_model: '',
    car_year: '',
    car_category: '',
    plate_number: '',
    car_condition: '',
    availability: '',

    lagos_daily_rate: '',
    airport_pickup_rate: '',
    lagos_to_abeokuta_rate: '',
    lagos_to_ado_ekiti_rate: '',
    lagos_to_akure_rate: '',
    lagos_to_ibadan_rate: '',
    lagos_to_ile_ife_rate: '',
    lagos_to_ondo_rate: '',
    lagos_to_osogbo_rate: '',
    overnight_allowance: '',

    bank_name: '',
    account_name: '',
    account_number: '',
    notes: '',
    agreement_accepted: false,
    insurance_accepted: false,
    driver_arrangement: '',
    insurer_name: '',
    insurance_reference: '',
    insurance_expiry: '',
    transmission: '',
    fuel_type: '',
    seats: '',
  })

  function updateField(name: string, value: string | boolean) {
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  async function submitApplication(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true); setMessage('')
    try {
      const response=await fetch('/api/owner-listings',{
        method:'POST',headers:{'Content-Type':'application/json',...(ownerCode?{'x-owner-code':ownerCode}:{})},
        body:JSON.stringify(form)
      })
      const data=await response.json()
      if(!response.ok)throw new Error(data.error)
      if(ownerCode)await loadOwner(ownerCode)
      setSuccess(true)
    } catch(e) {setMessage(e instanceof Error?e.message:'Unable to submit.')} finally {setSaving(false)}
  }

  if (success) {
    return (
      <main className="min-h-screen bg-[#f7f4fb] px-4 py-10">
        <div className="max-w-2xl mx-auto bg-white rounded-[2rem] p-8 shadow-sm border text-center">
          <h1 className="text-3xl font-black">Application received</h1>

          <p className="text-gray-600 mt-3">
            Thank you. Our team will review your owner registration (if new), vehicle details and insurance evidence. Approved owners can use their private access code to submit further cars.
          </p>

          <button onClick={()=>{setSuccess(false);setForm(prev=>({...prev,car_brand:"",car_model:"",car_year:"",plate_number:"",insurance_reference:"",insurance_expiry:"",insurer_name:"",insurance_accepted:false,agreement_accepted:false}))}} className="mt-6 bg-purple-700 text-white px-8 py-4 rounded-2xl font-bold">
              Return to owner listings
            </button>
        </div>
      </main>
    )
  }

  const inputClass = 'border rounded-2xl p-4 w-full'
  const sectionTitle = 'md:col-span-2 mt-4 text-xl font-black text-gray-950'
  const helperText = 'md:col-span-2 text-sm text-gray-500 -mt-2'

  return (
    <main className="min-h-screen bg-[#f7f4fb] px-4 py-8 md:py-12">
      <div className="max-w-5xl mx-auto">
        <div className="bg-white rounded-[2rem] p-6 md:p-10 shadow-sm border">
          <p className="text-sm font-bold text-purple-700">
            Vehicle owner portal
          </p>

          <h1 className="text-3xl md:text-5xl font-black mt-2">
            Register or list your car
          </h1>

          <p className="text-gray-600 mt-4">
            Register with your first vehicle. After your owner registration is approved, use your private access code to submit additional vehicles. Each vehicle needs insurance and safety review before it can appear publicly.
          </p>

          <section className="mt-6 rounded-2xl border bg-purple-50 p-5">
            {ownerCode ? <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-black">Welcome, {ownerName}</h2>
                <button type="button" onClick={()=>{setOwnerCode('');setAccessCode('');setOwnerName('');setListings([])}} className="text-sm font-bold text-purple-800">Sign out</button>
              </div>
              <h3 className="mt-4 font-bold">Your vehicle submissions</h3>
              {listings.length===0?<p className="text-sm text-gray-600">No vehicles submitted.</p>:<ul className="mt-2 divide-y">{listings.map(v=><li key={v.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><span>{v.car_brand} {v.car_model} · {v.plate_number}</span><span className="font-bold capitalize">{v.insurance_expiry && v.insurance_expiry<nigeriaDate()?'Insurance expired':v.listing_status==='available'?'Live listing':v.listing_status==='hidden'?'Approved · awaiting publication':v.listing_status?v.listing_status.replaceAll('_',' '):v.status.replaceAll('_',' ')}</span></li>)}</ul>}
              <p className="mt-3 text-sm text-gray-600">Add another vehicle below. You will not need to register again.</p>
            </>:<>
              <h2 className="font-black">Already approved?</h2>
              <p className="mt-1 text-sm text-gray-600">Enter the private owner access code supplied by Fountain Ride. Do not share it.</p>
              <form onSubmit={e=>{e.preventDefault();void loadOwner(accessCode.trim())}} className="mt-3 flex flex-wrap gap-2">
                <input type="password" autoComplete="off" aria-label="Owner access code" required value={accessCode} onChange={e=>setAccessCode(e.target.value)} className="min-w-0 flex-1 rounded-xl border bg-white p-3" placeholder="Private access code"/>
                <button className="rounded-xl bg-purple-700 px-5 py-3 font-bold text-white">Sign in</button>
              </form>
            </>}
          </section>
          {message&&<p role="alert" className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-900">{message}</p>}
          <form onSubmit={submitApplication} className="grid md:grid-cols-2 gap-4 mt-8">
            {!ownerCode && <>
            <h2 className={sectionTitle}>Owner details</h2>

            <input className={inputClass} placeholder="Owner name" required value={form.owner_name} onChange={(e) => updateField('owner_name', e.target.value)} />
            <input className={inputClass} placeholder="Phone number" required value={form.phone} onChange={(e) => updateField('phone', e.target.value)} />
            <input className={inputClass} placeholder="WhatsApp number" value={form.whatsapp} onChange={(e) => updateField('whatsapp', e.target.value)} />
            <input className={inputClass} placeholder="Owner / car location" required value={form.location} onChange={(e) => updateField('location', e.target.value)} />

            </>}
            <h2 className={sectionTitle}>Vehicle details</h2>

            <input className={inputClass} placeholder="Car brand e.g Toyota" required value={form.car_brand} onChange={(e) => updateField('car_brand', e.target.value)} />
            <input className={inputClass} placeholder="Car model e.g Camry" required value={form.car_model} onChange={(e) => updateField('car_model', e.target.value)} />
            <input className={inputClass} placeholder="Year e.g 2014" required min="1900" type="number" value={form.car_year} onChange={(e) => updateField('car_year', e.target.value)} />
            <input className={inputClass} placeholder="Category e.g Sedan, SUV, Bus" value={form.car_category} onChange={(e) => updateField('car_category', e.target.value)} />
            <input className={inputClass} placeholder="Plate number" required value={form.plate_number} onChange={(e) => updateField('plate_number', e.target.value)} />

            <select className={inputClass} value={form.car_condition} onChange={(e) => updateField('car_condition', e.target.value)}>
              <option value="">Car condition</option>
              <option value="excellent">Excellent</option>
              <option value="very_good">Very good</option>
              <option value="good">Good</option>
              <option value="needs_review">Needs review</option>
            </select>

            <select required className={inputClass} value={form.availability} onChange={(e) => updateField('availability', e.target.value)}>
              <option value="">Availability</option>
              <option value="weekdays">Weekdays</option>
              <option value="weekends">Weekends</option>
              <option value="selected_days">Selected days</option>
              <option value="full_time">Full time</option>
            </select>

            <select required className={inputClass} aria-label="Transmission" value={form.transmission} onChange={e=>updateField('transmission',e.target.value)}><option value="">Transmission</option><option>Automatic</option><option>Manual</option></select>
            <input required className={inputClass} placeholder="Fuel type" value={form.fuel_type} onChange={e=>updateField('fuel_type',e.target.value)}/>
            <input required type="number" min="1" max="100" className={inputClass} placeholder="Passenger seats" value={form.seats} onChange={e=>updateField('seats',e.target.value)}/>
            <h2 className={sectionTitle}>Driver arrangement and insurance</h2>
            <p className={helperText}>Every vehicle needs valid insurance covering paid passenger hire, including owner-driven vehicles. <Link href="/owner-insurance-policy" target="_blank" className="font-bold text-purple-700 underline">Read the listing and insurance requirements</Link>.</p>
            <select required className={inputClass} aria-label="Driver arrangement" value={form.driver_arrangement} onChange={e=>updateField('driver_arrangement',e.target.value)}>
              <option value="">Who will drive?</option><option value="owner_driver">I will drive my own vehicle</option><option value="insured_other_driver">Another driver expressly covered by insurance</option>
            </select>
            <input required className={inputClass} placeholder="Insurance company" value={form.insurer_name} onChange={e=>updateField('insurer_name',e.target.value)}/>
            <input required className={inputClass} placeholder="Insurance policy / certificate number" value={form.insurance_reference} onChange={e=>updateField('insurance_reference',e.target.value)}/>
            <label className="text-sm font-semibold text-gray-700">Insurance expiry date<input required type="date" min={nigeriaDate()} className={inputClass} value={form.insurance_expiry} onChange={e=>updateField('insurance_expiry',e.target.value)}/></label>
            <label className="md:col-span-2 flex items-start gap-3 rounded-2xl border bg-purple-50 p-4 text-sm leading-6">
              <input required type="checkbox" checked={form.insurance_accepted} onChange={e=>updateField('insurance_accepted',e.target.checked)} className="mt-1"/>
              I have read and agree to the insurance requirements. I confirm valid cover for the declared driver and paid passenger hire, and will provide evidence for verification before publication.
            </label>
            <h2 className={sectionTitle}>Route pricing</h2>

            <p className={helperText}>
              Please enter the amount you want to receive for each route.
              Fountain Ride calculates a guide public rate that accounts for its 15% platform fee. Final quotations are confirmed through the platform.
            </p>

            <input className={inputClass} placeholder="Daily hire owner rate" required min="1" type="number" value={form.lagos_daily_rate} onChange={(e) => updateField('lagos_daily_rate', e.target.value)} />
            <input className={inputClass} placeholder="Airport pickup rate" type="number" value={form.airport_pickup_rate} onChange={(e) => updateField('airport_pickup_rate', e.target.value)} />
            <input className={inputClass} placeholder="Lagos to Abeokuta rate" type="number" value={form.lagos_to_abeokuta_rate} onChange={(e) => updateField('lagos_to_abeokuta_rate', e.target.value)} />
            <input className={inputClass} placeholder="Lagos to Ado-Ekiti rate" type="number" value={form.lagos_to_ado_ekiti_rate} onChange={(e) => updateField('lagos_to_ado_ekiti_rate', e.target.value)} />
            <input className={inputClass} placeholder="Lagos to Akure rate" type="number" value={form.lagos_to_akure_rate} onChange={(e) => updateField('lagos_to_akure_rate', e.target.value)} />
            <input className={inputClass} placeholder="Lagos to Ibadan rate" type="number" value={form.lagos_to_ibadan_rate} onChange={(e) => updateField('lagos_to_ibadan_rate', e.target.value)} />
            <input className={inputClass} placeholder="Lagos to Ile-Ife rate" type="number" value={form.lagos_to_ile_ife_rate} onChange={(e) => updateField('lagos_to_ile_ife_rate', e.target.value)} />
            <input className={inputClass} placeholder="Lagos to Ondo rate" type="number" value={form.lagos_to_ondo_rate} onChange={(e) => updateField('lagos_to_ondo_rate', e.target.value)} />
            <input className={inputClass} placeholder="Lagos to Osogbo rate" type="number" value={form.lagos_to_osogbo_rate} onChange={(e) => updateField('lagos_to_osogbo_rate', e.target.value)} />
            <input className={inputClass} placeholder="Overnight allowance" type="number" value={form.overnight_allowance} onChange={(e) => updateField('overnight_allowance', e.target.value)} />

            {!ownerCode && <>
            <h2 className={sectionTitle}>Bank details for payout</h2>

            <input className={inputClass} placeholder="Bank name" value={form.bank_name} onChange={(e) => updateField('bank_name', e.target.value)} />
            <input className={inputClass} placeholder="Account name" value={form.account_name} onChange={(e) => updateField('account_name', e.target.value)} />
            <input className={inputClass} placeholder="Account number" value={form.account_number} onChange={(e) => updateField('account_number', e.target.value)} />

            </>}
            <h2 className={sectionTitle}>Additional notes</h2>

            <textarea
              className="md:col-span-2 border rounded-2xl p-4 min-h-[120px]"
              placeholder="Tell us anything important about the vehicle, availability, driver arrangement, routes covered, or special conditions."
              value={form.notes}
              onChange={(e) => updateField('notes', e.target.value)}
            />

            <div className="md:col-span-2 bg-[#f7f4fb] rounded-3xl p-5 border">
              <label className="flex gap-3 items-start">
                <input required type="checkbox" checked={form.agreement_accepted} onChange={(e) => updateField('agreement_accepted', e.target.checked)} className="mt-1" />

                <span className="text-sm text-gray-700 leading-relaxed">
                  I confirm that the vehicle information provided is accurate. I
                  understand that Fountain Ride will review this application
                  before any listing goes live. I agree that Fountain Ride may
                  apply its platform fee to determine
                  the final public listing price, and manage customer bookings
                  through its platform. I also agree not to bypass Fountain Ride
                  for direct transactions with customers introduced through the
                  platform.
                </span>
              </label>
            </div>

            <button disabled={saving} className="md:col-span-2 bg-purple-700 hover:bg-purple-800 disabled:bg-purple-300 text-white py-4 rounded-2xl font-bold">
              {saving ? 'Submitting...' : ownerCode ? 'Submit another vehicle' : 'Register and submit vehicle'}
            </button>
          </form>
        </div>
      </div>
    </main>
  )
}
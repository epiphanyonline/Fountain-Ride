import Link from 'next/link'
import { OWNER_POLICY_VERSION, ownerInsuranceRules } from '../../lib/ownerInsurance'

export default function OwnerInsurancePolicy() {
  return <main className="min-h-screen bg-[#f7f4fb] px-4 py-10">
    <article className="mx-auto max-w-3xl rounded-[2rem] border bg-white p-6 shadow-sm sm:p-10 print:border-0 print:shadow-none">
      <Link href="/list-your-car" className="font-bold text-purple-700 print:hidden">← Vehicle owner registration</Link>
      <h1 className="mt-5 text-3xl font-black tracking-tight sm:text-4xl">Vehicle owner listing and insurance requirements</h1>
      <p className="mt-2 text-sm text-gray-500">Fountain Ride Mobile Garage · Version {OWNER_POLICY_VERSION}</p>
      <p className="mt-6 leading-7 text-gray-700">These requirements apply to every partner vehicle, regardless of how often it is listed.</p>
      <ol className="mt-5 list-decimal space-y-5 pl-6 leading-7 text-gray-700">
        {ownerInsuranceRules.map(rule => <li key={rule}>{rule}</li>)}
      </ol>
      <p className="mt-7 rounded-xl bg-purple-50 p-4 font-semibold text-purple-950">No valid hire cover means no hire. Owner-driver arrangements are not an exception to insurance requirements.</p>
      <p className="mt-5 text-sm text-gray-600">Reference: <a href="https://naicom.gov.ng/wp-content/uploads/2025/10/NIGERIA-INDUSTRY-INSURANCE_052600.pdf#page=53" className="underline text-purple-700" target="_blank" rel="noreferrer">Nigerian Insurance Industry Reform Act 2025, section 84</a>. Owners should confirm cover with their insurer before accepting any trip.</p>
    </article>
  </main>
}

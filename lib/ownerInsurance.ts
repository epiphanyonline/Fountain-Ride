export const OWNER_POLICY_VERSION = '2026-12-v1'
export const ownerInsuranceRules = [
  'Every listed vehicle must have valid motor insurance covering its intended paid passenger hire, including the legally required third-party and fare-paying passenger protection. A private-use policy alone is not sufficient unless the insurer expressly confirms the intended hire is covered.',
  'If another driver will operate the vehicle, the insurer must expressly cover that driver and the proposed use. Where such cover is unavailable, only the verified vehicle owner may drive, provided their own insurance covers paid hire. No vehicle may operate uninsured, even for a weekend or occasional hire.',
  'The owner must provide a valid driving licence (when driving), proof of ownership, roadworthiness and insurance certificate or insurer confirmation for review. Fountain Ride must verify the driver arrangement and policy dates before approving a listing.',
  'Owners must disclose restrictions, exclusions, named drivers, expiry dates and changes to cover. No substitution of driver or vehicle without prior verification. Renewal evidence must be supplied before expiry; listings with expired cover must not accept new bookings.',
  'Vehicles must remain roadworthy, clean and legally permitted for the intended journeys. The owner must immediately notify Fountain Ride of any accident, damage, theft, insurance cancellation or material change, and cooperate with the insurer and relevant authorities.',
  'Listing availability (weekends, selected dates or full time) does not waive these requirements. Fountain Ride does not itself provide or guarantee insurance. A booking is subject to verification of cover for the full trip and the actual driver.'
] as const

export function nigeriaDate(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}
export function validCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(value + 'T00:00:00Z')
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

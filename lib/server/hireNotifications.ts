import 'server-only'
import { getSupabaseAdmin } from './supabaseAdmin'

type Kind = 'driver' | 'vehicle'
type Event = 'acknowledgement' | 'quotation' | 'message'

/** Best-effort email; notification failure must never roll back a saved booking. */
export async function notifyHireCustomer(kind: Kind, id: string, event: Event) {
  const key = process.env.RESEND_API_KEY
  const from = process.env.FOUNTAIN_RIDE_NOTIFICATION_FROM
  const site = process.env.NEXT_PUBLIC_SITE_URL
  if (!key || !from || !site) {
    console.warn('Hire notification unavailable: provider not configured', kind, event)
    return
  }
  try {
    const db = getSupabaseAdmin()
    const prefix = kind === 'driver' ? 'driver_hire' : 'vehicle_hire'
    const { data: request, error: requestError } = await db.from(prefix + '_requests')
      .select('customer_email,booking_ref').eq('id', id).maybeSingle()
    if (requestError) throw new Error('Request lookup failed')
    if (!request?.customer_email) return
    const { data: access, error: accessError } = await db.from(prefix + '_customer_access')
      .select('access_token').eq(prefix + '_request_id', id).is('revoked_at', null).limit(1).maybeSingle()
    if (accessError || !access?.access_token) throw new Error('Booking access unavailable')
    const url = new URL((kind === 'driver' ? '/hire-driver/requests/' : '/vehicle-hire/requests/') + encodeURIComponent(id), site)
    if (url.protocol !== 'https:') throw new Error('HTTPS notification URL required')
    url.hash = 'access=' + encodeURIComponent(access.access_token)
    const title = event === 'acknowledgement' ? 'We received your request' : event === 'quotation' ? 'Your quotation is ready' : 'You have a new booking message'
    const description = event === 'acknowledgement'
      ? 'Thank you for choosing Fountain Ride. Keep this private link to return to your request. We will email you when there is an update.'
      : 'There is an update to your Fountain Ride request. Open your private booking link to view it and reply.'
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [request.customer_email], subject: 'Fountain Ride: ' + title,
        text: title + '\n\n' + description + '\n\nBooking reference: ' + request.booking_ref + '\n' + url.toString() + '\n\nDo not forward this private link.',
        tags: [{ name: 'event', value: event }, { name: 'service', value: kind }] }),
      signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) console.error('Hire notification provider rejected request', kind, event, response.status)
  } catch {
    console.error('Hire notification failed', kind, event)
  }
}

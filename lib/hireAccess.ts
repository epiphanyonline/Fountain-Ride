/** Restore an existing private booking token only after the booking API verifies it. */
export async function restoreHireAccess(kind: 'driver' | 'vehicle', id: string) {
  const fragment = new URLSearchParams(window.location.hash.slice(1))
  const token = fragment.get('access')
  if (!token) return
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
  if (!/^[a-f0-9]{64}$/i.test(token)) return
  try {
    const response = await fetch('/api/marketplace/' + kind + '-hire/' + encodeURIComponent(id), {
      headers: { ['x-' + kind + '-hire-access-token']: token }, cache: 'no-store',
    })
    if (!response.ok) return
    localStorage.setItem(kind === 'driver' ? 'fountain_driver_hire_access_' + id : 'vehicleHireAccess:' + id, token)
  } catch { /* preserve any existing access on transient failure */ }
}
export async function copyHireAccess(kind: 'driver' | 'vehicle', id: string) {
  const token = localStorage.getItem(kind === 'driver' ? 'fountain_driver_hire_access_' + id : 'vehicleHireAccess:' + id)
  if (!token) throw new Error('Booking access unavailable')
  const url = new URL(window.location.pathname, window.location.origin)
  url.hash = 'access=' + encodeURIComponent(token)
  await navigator.clipboard.writeText(url.toString())
}

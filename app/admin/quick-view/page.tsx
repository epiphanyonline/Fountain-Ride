import { redirect } from 'next/navigation'
import { isAdminSession } from '../../../lib/server/adminSession'
import QuickView from './QuickView'
export const dynamic = 'force-dynamic'
export default async function Page() {
  if (!(await isAdminSession())) redirect('/admin/login?next=/admin/quick-view')
  return <QuickView />
}

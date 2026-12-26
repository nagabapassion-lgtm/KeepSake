import { Navigate, Route, Routes } from 'react-router-dom'
import { useRepo } from '../lib/repository'
import LoginGate from '../components/admin/LoginGate'
import AdminLayout from '../components/admin/AdminLayout'
import DashboardList from '../components/admin/DashboardList'
import WrappedStudio from '../components/admin/WrappedStudio'
import PasswordRecovery from '../components/admin/PasswordRecovery'
import UsageDashboard from '../components/admin/UsageDashboard'

export default function AdminPage() {
  const { authed, authLoading, recoveryMode } = useRepo()

  if (authLoading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-neutral-100 text-neutral-400">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-700" />
      </div>
    )
  }

  if (recoveryMode) return <PasswordRecovery />

  if (!authed) return <LoginGate />

  return (
    <AdminLayout>
      <Routes>
        <Route index element={<DashboardList />} />
        <Route path="new" element={<WrappedStudio />} />
        <Route path="edit/:id" element={<WrappedStudio />} />
        <Route path="usage" element={<UsageDashboard />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </AdminLayout>
  )
}

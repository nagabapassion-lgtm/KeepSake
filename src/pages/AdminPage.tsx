import { Navigate, Route, Routes } from 'react-router-dom'
import { useRepo } from '../lib/repository'
import LoginGate from '../components/admin/LoginGate'
import AdminLayout from '../components/admin/AdminLayout'
import DashboardList from '../components/admin/DashboardList'
import WrappedStudio from '../components/admin/WrappedStudio'

export default function AdminPage() {
  const { authed } = useRepo()

  if (!authed) return <LoginGate />

  return (
    <AdminLayout>
      <Routes>
        <Route index element={<DashboardList />} />
        <Route path="new" element={<WrappedStudio />} />
        <Route path="edit/:id" element={<WrappedStudio />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </AdminLayout>
  )
}

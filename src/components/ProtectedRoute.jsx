import { Navigate, Outlet } from 'react-router-dom'

export default function ProtectedRoute({ session }) {
  // Kama hakuna token, mrudishe kwenye ukurasa wa kuingia
  if (!session?.token) {
    return <Navigate to="/" replace />
  }
  
  // Kama ana token, mruhusu kuona kurasa za ndani
  return <Outlet />
}

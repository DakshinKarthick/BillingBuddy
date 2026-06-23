import { Navigate, Routes, Route } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import Layout from './components/Layout'
import Login from './pages/Login'
import Setup from './pages/Setup'
import Dashboard from './pages/Dashboard'
import Billing from './pages/Billing'
import Invoices from './pages/Invoices'
import InvoiceView from './pages/InvoiceView'
import Products from './pages/Products'
import Customers from './pages/Customers'
import Users from './pages/Users'
import Reports from './pages/Reports'
import Settings from './pages/Settings'

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/setup" element={<Setup />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        {/* Default landing: always go straight to New Bill for every role */}
        <Route index element={<Navigate to="/billing" replace />} />
        <Route
          path="dashboard"
          element={
            <ProtectedRoute roles={['ADMIN', 'MANAGER']}>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route path="billing" element={<Billing />} />
        <Route path="invoices" element={<Invoices />} />
        <Route path="invoices/:id" element={<InvoiceView />} />
        <Route
          path="products"
          element={
            <ProtectedRoute roles={['ADMIN', 'MANAGER']}>
              <Products />
            </ProtectedRoute>
          }
        />
        <Route
          path="customers"
          element={
            <ProtectedRoute roles={['ADMIN', 'MANAGER']}>
              <Customers />
            </ProtectedRoute>
          }
        />
        <Route
          path="reports"
          element={
            <ProtectedRoute roles={['ADMIN', 'MANAGER']}>
              <Reports />
            </ProtectedRoute>
          }
        />
        <Route
          path="users"
          element={
            <ProtectedRoute roles={['ADMIN']}>
              <Users />
            </ProtectedRoute>
          }
        />
        <Route
          path="settings"
          element={
            <ProtectedRoute roles={['ADMIN']}>
              <Settings />
            </ProtectedRoute>
          }
        />
      </Route>
    </Routes>
  )
}

export default App

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ProtectedRoute } from '@/modules/auth/components/ProtectedRoute'
import { PermissionRoute } from '@/modules/auth/components/PermissionRoute'
import { LoginPage } from '@/modules/auth/pages/LoginPage'
import { AppLayout } from '@/layouts/AppLayout'
import { DashboardPage } from '@/modules/dashboard/pages/DashboardPage'
import { CustomersPage } from '@/modules/customers/pages/CustomersPage'
import { CustomerFormPage } from '@/modules/customers/pages/CustomerFormPage'
import { CustomerDetailPage } from '@/modules/customers/pages/CustomerDetailPage'
import { VehiclesPage } from '@/modules/vehicles/pages/VehiclesPage'
import { VehicleFormPage } from '@/modules/vehicles/pages/VehicleFormPage'
import { VehicleDetailPage } from '@/modules/vehicles/pages/VehicleDetailPage'
import { BookingsPage } from '@/modules/bookings/pages/BookingsPage'
import { BookingFormPage } from '@/modules/bookings/pages/BookingFormPage'
import { RepairOrdersPage } from '@/modules/repair-orders/pages/RepairOrdersPage'
import { RepairOrderFormPage } from '@/modules/repair-orders/pages/RepairOrderFormPage'
import { RepairOrderDetailPage } from '@/modules/repair-orders/pages/RepairOrderDetailPage'
import { EstimationsPage } from '@/modules/estimations/pages/EstimationsPage'
import { EstimationFormPage } from '@/modules/estimations/pages/EstimationFormPage'
import { InspectionsPage } from '@/modules/inspections/pages/InspectionsPage'
import { InspectionFormPage } from '@/modules/inspections/pages/InspectionFormPage'
import { PartsPage } from '@/modules/parts/pages/PartsPage'
import { PartFormPage } from '@/modules/parts/pages/PartFormPage'
import { SuppliersPage } from '@/modules/parts/pages/SuppliersPage'
import { PurchaseOrdersPage } from '@/modules/parts/pages/PurchaseOrdersPage'
import { AccountingPage } from '@/modules/accounting/pages/AccountingPage'
import { HrPage } from '@/modules/hr/pages/HrPage'
import { CrmPage } from '@/modules/crm/pages/CrmPage'
import { SecuritySettingsPage } from '@/modules/settings/pages/SecuritySettingsPage'
import { UsersPage } from '@/modules/users/pages/UsersPage'
import { ReportsPage } from '@/modules/reports/pages/ReportsPage'
import { AuditLogsPage } from '@/modules/settings/pages/AuditLogsPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      retry: 1,
    },
  },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route element={<PermissionRoute anyOf={['dashboard:view']} />}>
                <Route index element={<DashboardPage />} />
                <Route path="reports" element={<ReportsPage />} />
              </Route>

              <Route element={<PermissionRoute anyOf={['customers:read']} />}>
                <Route path="customers" element={<CustomersPage />} />
                <Route path="customers/:id" element={<CustomerDetailPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['customers:write']} />}>
                <Route path="customers/new" element={<CustomerFormPage />} />
              </Route>

              <Route element={<PermissionRoute anyOf={['vehicles:read']} />}>
                <Route path="vehicles" element={<VehiclesPage />} />
                <Route path="vehicles/:id" element={<VehicleDetailPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['vehicles:write']} />}>
                <Route path="vehicles/new" element={<VehicleFormPage />} />
              </Route>

              <Route element={<PermissionRoute anyOf={['bookings:read']} />}>
                <Route path="bookings" element={<BookingsPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['bookings:write']} />}>
                <Route path="bookings/new" element={<BookingFormPage />} />
              </Route>

              <Route element={<PermissionRoute anyOf={['repair_orders:read']} />}>
                <Route path="repair-orders" element={<RepairOrdersPage />} />
                <Route path="repair-orders/:id" element={<RepairOrderDetailPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['repair_orders:write']} />}>
                <Route path="repair-orders/new" element={<RepairOrderFormPage />} />
              </Route>

              <Route element={<PermissionRoute anyOf={['estimations:read']} />}>
                <Route path="estimations" element={<EstimationsPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['estimations:write']} />}>
                <Route path="estimations/new" element={<EstimationFormPage />} />
              </Route>

              <Route element={<PermissionRoute anyOf={['inspections:read']} />}>
                <Route path="inspections" element={<InspectionsPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['inspections:write']} />}>
                <Route path="inspections/new" element={<InspectionFormPage />} />
              </Route>

              <Route element={<PermissionRoute anyOf={['parts:read']} />}>
                <Route path="parts" element={<PartsPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['parts:write']} />}>
                <Route path="parts/new" element={<PartFormPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['suppliers:read']} />}>
                <Route path="suppliers" element={<SuppliersPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['purchase_orders:read']} />}>
                <Route path="purchase-orders" element={<PurchaseOrdersPage />} />
              </Route>

              <Route element={<PermissionRoute anyOf={['accounting:read']} />}>
                <Route path="accounting" element={<AccountingPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['hr:read']} />}>
                <Route path="hr" element={<HrPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['crm:read']} />}>
                <Route path="crm" element={<CrmPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['users:read']} />}>
                <Route path="users" element={<UsersPage />} />
                <Route path="settings/audit" element={<AuditLogsPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['settings:security']} />}>
                <Route path="settings/security" element={<SecuritySettingsPage />} />
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}

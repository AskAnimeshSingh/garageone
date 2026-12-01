import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ProtectedRoute } from '@/modules/auth/components/ProtectedRoute'
import { PermissionRoute } from '@/modules/auth/components/PermissionRoute'
import { PlatformRoute } from '@/modules/auth/components/PlatformRoute'
import { WorkshopRoute } from '@/modules/auth/components/WorkshopRoute'
import { LoginPage } from '@/modules/auth/pages/LoginPage'
import { AppLayout } from '@/layouts/AppLayout'
import { ModuleDashboardPage } from '@/modules/dashboard/pages/ModuleDashboardPage'
import { CustomersPage } from '@/modules/customers/pages/CustomersPage'
import { CustomerFormPage } from '@/modules/customers/pages/CustomerFormPage'
import { CustomerDetailPage } from '@/modules/customers/pages/CustomerDetailPage'
import { VehiclesPage } from '@/modules/vehicles/pages/VehiclesPage'
import { VehicleFormPage } from '@/modules/vehicles/pages/VehicleFormPage'
import { VehicleDetailPage } from '@/modules/vehicles/pages/VehicleDetailPage'
import { BookingsPage } from '@/modules/bookings/pages/BookingsPage'
import { BookingFormPage } from '@/modules/bookings/pages/BookingFormPage'
import { BookingDetailPage } from '@/modules/bookings/pages/BookingDetailPage'
import { RepairOrdersPage } from '@/modules/repair-orders/pages/RepairOrdersPage'
import { RepairOrderFormPage } from '@/modules/repair-orders/pages/RepairOrderFormPage'
import { RepairOrderDetailPage } from '@/modules/repair-orders/pages/RepairOrderDetailPage'
import { EstimationsPage } from '@/modules/estimations/pages/EstimationsPage'
import { EstimationFormPage } from '@/modules/estimations/pages/EstimationFormPage'
import { EstimationDetailPage } from '@/modules/estimations/pages/EstimationDetailPage'
import { InspectionsPage } from '@/modules/inspections/pages/InspectionsPage'
import { InspectionFormPage } from '@/modules/inspections/pages/InspectionFormPage'
import { InspectionDetailPage } from '@/modules/inspections/pages/InspectionDetailPage'
import { PartsPage } from '@/modules/parts/pages/PartsPage'
import { PartFormPage } from '@/modules/parts/pages/PartFormPage'
import { SuppliersPage } from '@/modules/parts/pages/SuppliersPage'
import { PurchaseOrdersPage } from '@/modules/parts/pages/PurchaseOrdersPage'
import { AccountingPage } from '@/modules/accounting/pages/AccountingPage'
import { HrPage } from '@/modules/hr/pages/HrPage'
import { EmployeeDetailPage } from '@/modules/hr/pages/EmployeeDetailPage'
import { EmployeeFormPage } from '@/modules/hr/pages/EmployeeFormPage'
import { CrmPage } from '@/modules/crm/pages/CrmPage'
import { SecuritySettingsPage } from '@/modules/settings/pages/SecuritySettingsPage'
import { UsersPage } from '@/modules/users/pages/UsersPage'
import { RolesPage } from '@/modules/users/pages/RolesPage'
import { ReportsPage } from '@/modules/reports/pages/ReportsPage'
import { AuditLogsPage } from '@/modules/settings/pages/AuditLogsPage'
import { SuperPanelPage } from '@/modules/platform/pages/SuperPanelPage'
import { SuperPanelLayout } from '@/layouts/SuperPanelLayout'
import { JobBoardPage } from '@/modules/repair-orders/pages/JobBoardPage'
import { NotificationsPage } from '@/modules/notifications/pages/NotificationsPage'
import { TechniciansPage } from '@/modules/technicians/pages/TechniciansPage'
import { TechnicianDetailPage } from '@/modules/technicians/pages/TechnicianDetailPage'
import { TechnicianFormPage } from '@/modules/technicians/pages/TechnicianFormPage'
import { PortalLayout } from '@/layouts/PortalLayout'
import { TechnicianPortalPage } from '@/modules/portal/pages/TechnicianPortalPage'
import { QcPortalPage } from '@/modules/portal/pages/QcPortalPage'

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
            <Route element={<PlatformRoute />}>
              <Route element={<SuperPanelLayout />}>
                <Route path="platform" element={<SuperPanelPage />} />
                <Route path="platform/:tab" element={<SuperPanelPage />} />
              </Route>
            </Route>

            <Route element={<WorkshopRoute />}>
            <Route element={<PortalLayout />}>
              <Route path="portal/technician" element={<TechnicianPortalPage />} />
              <Route path="portal/qc" element={<QcPortalPage />} />
            </Route>
            <Route element={<AppLayout />}>
              <Route element={<PermissionRoute anyOf={['dashboard:view']} />}>
                <Route index element={<ModuleDashboardPage moduleId="overview" />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
              </Route>

              <Route element={<PermissionRoute anyOf={['repair_orders:read']} />}>
                <Route path="m/operations" element={<ModuleDashboardPage moduleId="operations" />} />
                <Route
                  path="m/operations/reports"
                  element={<ReportsPage moduleId="operations" />}
                />
              </Route>
              <Route element={<PermissionRoute anyOf={['parts:read']} />}>
                <Route path="m/parts" element={<ModuleDashboardPage moduleId="parts" />} />
                <Route path="m/parts/reports" element={<ReportsPage moduleId="parts" />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['accounting:read']} />}>
                <Route
                  path="m/accounting"
                  element={<ModuleDashboardPage moduleId="accounting" />}
                />
                <Route
                  path="m/accounting/reports"
                  element={<ReportsPage moduleId="accounting" />}
                />
              </Route>
              <Route element={<PermissionRoute anyOf={['hr:read']} />}>
                <Route path="m/hr" element={<ModuleDashboardPage moduleId="hr" />} />
                <Route path="m/hr/reports" element={<ReportsPage moduleId="hr" />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['crm:read']} />}>
                <Route path="m/crm" element={<ModuleDashboardPage moduleId="crm" />} />
                <Route path="m/crm/reports" element={<ReportsPage moduleId="crm" />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['users:read']} />}>
                <Route path="m/system" element={<ModuleDashboardPage moduleId="system" />} />
              </Route>

              <Route element={<PermissionRoute anyOf={['customers:read']} />}>
                <Route path="customers" element={<CustomersPage />} />
                <Route path="customers/:id" element={<CustomerDetailPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['customers:write']} />}>
                <Route path="customers/new" element={<CustomerFormPage />} />
                <Route path="customers/:id/edit" element={<CustomerFormPage />} />
              </Route>

              <Route element={<PermissionRoute anyOf={['vehicles:read']} />}>
                <Route path="vehicles" element={<VehiclesPage />} />
                <Route path="vehicles/:id" element={<VehicleDetailPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['vehicles:write']} />}>
                <Route path="vehicles/new" element={<VehicleFormPage />} />
                <Route path="vehicles/:id/edit" element={<VehicleFormPage />} />
              </Route>

              <Route element={<PermissionRoute anyOf={['bookings:read']} />}>
                <Route path="bookings" element={<BookingsPage />} />
                <Route path="bookings/:id" element={<BookingDetailPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['bookings:write']} />}>
                <Route path="bookings/new" element={<BookingFormPage />} />
                <Route path="bookings/:id/edit" element={<BookingFormPage />} />
              </Route>

              <Route element={<PermissionRoute anyOf={['repair_orders:read']} />}>
                <Route path="repair-orders" element={<RepairOrdersPage />} />
                <Route path="job-board" element={<JobBoardPage />} />
                <Route path="repair-orders/:id" element={<RepairOrderDetailPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['repair_orders:write']} />}>
                <Route path="repair-orders/new" element={<RepairOrderFormPage />} />
              </Route>

              <Route element={<PermissionRoute anyOf={['estimations:read']} />}>
                <Route path="estimations" element={<EstimationsPage />} />
                <Route path="estimations/:id" element={<EstimationDetailPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['estimations:write']} />}>
                <Route path="estimations/new" element={<EstimationFormPage />} />
                <Route path="estimations/:id/edit" element={<EstimationFormPage />} />
              </Route>

              <Route element={<PermissionRoute anyOf={['inspections:read']} />}>
                <Route path="inspections" element={<InspectionsPage />} />
                <Route path="inspections/:id" element={<InspectionDetailPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['inspections:write']} />}>
                <Route path="inspections/new" element={<InspectionFormPage />} />
                <Route path="inspections/:id/edit" element={<InspectionFormPage />} />
              </Route>

              <Route element={<PermissionRoute anyOf={['parts:read']} />}>
                <Route path="parts" element={<PartsPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['parts:write']} />}>
                <Route path="parts/new" element={<PartFormPage />} />
                <Route path="parts/:id/edit" element={<PartFormPage />} />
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
                <Route path="hr/employees/:id" element={<EmployeeDetailPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['hr:write']} />}>
                <Route path="hr/employees/:id/edit" element={<EmployeeFormPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['technicians:read']} />}>
                <Route path="technicians" element={<TechniciansPage />} />
                <Route path="technicians/:id" element={<TechnicianDetailPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['technicians:write']} />}>
                <Route path="technicians/new" element={<TechnicianFormPage />} />
                <Route path="technicians/:id/edit" element={<TechnicianFormPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['crm:read']} />}>
                <Route path="crm" element={<CrmPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['users:read']} />}>
                <Route path="users" element={<UsersPage />} />
                <Route path="roles" element={<RolesPage />} />
                <Route path="settings/audit" element={<AuditLogsPage />} />
              </Route>
              <Route element={<PermissionRoute anyOf={['settings:security']} />}>
                <Route path="settings/security" element={<SecuritySettingsPage />} />
              </Route>
            </Route>
            </Route>
          </Route>
          <Route path="admin" element={<Navigate to="/platform" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}

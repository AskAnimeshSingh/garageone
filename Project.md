Workshop Management System – Complete RAG Context Document (Admin Focus)Use this entire document as RAG / system context for any AI coding assistant. It contains the full project understanding, Admin-side requirements, and setup instructions.1. Project OverviewProject Name: Workshop Management System (Garage Management System)Objective:

Build a unified, multi-tenant, multi-location digital platform to manage the complete Auto Garage workshop lifecycle — from Pre-service (booking, estimation, inspection) to Post-service (delivery, reminders, feedback, marketing).Platforms:
Web Admin Panel (React.js) – Primary focus for this document
Mobile Apps (React Native) – Android + iOS (Technician + Customer)
Backend: Node.js
Database: PostgreSQL
Core Characteristics:
Multi-tenant (strict data isolation between garages)
Multi-location support
Role-Based Access Control (RBAC)
Real-time updates (WebSockets)
Offline support for technicians (sync later)
Multi-language (English + Arabic)
Multi-currency
Electronic signatures
Full audit logs
Strong security (encryption at rest & in transit, 2FA)
Five Main Modules:
Operation / Repair Order Module
Spare Parts & Purchasing Module
Accounting Module
Human Resource Module
CRM & Marketing Module
2. Technology Stack & Installation GuideRecommended StackBackend
Node.js (LTS)
Express.js or NestJS (recommended NestJS for modularity)
PostgreSQL
Prisma or TypeORM
Redis (caching + queues)
Socket.io or native WebSockets
JWT + Passport / Auth0 style auth
Bull / BullMQ for background jobs
AWS S3 / Cloudinary for file storage
Frontend (Admin Panel)
React.js (Vite)
TypeScript
React Router
TanStack Query (React Query)
Zustand or Redux Toolkit
Tailwind CSS + shadcn/ui or Ant Design
React Hook Form + Zod
Recharts / Chart.js for dashboards
i18next (English + Arabic)
Socket.io-client
Mobile (later)
React Native + Expo or bare
Offline-first with WatermelonDB or Realm
Installation Prompt (Copy-Paste Ready)Bash# 1. Create Backend
npx @nestjs/cli new workshop-backend
cd workshop-backend
npm install @nestjs/config @nestjs/jwt @nestjs/passport passport passport-jwt
npm install @prisma/client prisma
npm install class-validator class-transformer
npm install socket.io @nestjs/websockets
npm install bullmq ioredis
npm install aws-sdk multer
npm install bcryptjs
npx prisma init

# 2. Create Admin Frontend
npm create vite@latest workshop-admin -- --template react-ts
cd workshop-admin
npm install
npm install react-router-dom @tanstack/react-query axios
npm install zustand
npm install tailwindcss postcss autoprefixer
npx tailwindcss init -p
npm install @hookform/resolvers react-hook-form zod
npm install i18next react-i18next
npm install recharts
npm install socket.io-client
npm install lucide-react date-fnsEnvironment Variables (example)textDATABASE_URL=
JWT_SECRET=
REDIS_URL=
AWS_S3_BUCKET=
FRONTEND_URL=3. Admin Panel – Roles & Access












































RoleMain ResponsibilitiesAccess LevelSuper AdminManage tenants, plans, global settingsFull systemGarage Owner / ManagerDashboards, reports, multi-branch, approvalsHighService AdvisorBookings, Job Cards, Estimations, Customer communicationCore operationsController / ForemanAssign technicians, monitor WIP, job statusOperationsParts ManagerInventory, Purchase Orders, StockInventoryAccountantInvoices, Payments, Ledgers, Tax, ReportsFinanceHR AdminEmployees, Attendance, Payroll, PerformanceHRAll actions must be logged (Audit Trail). Sensitive actions require 2FA for Admins.4. Detailed Admin Functionalities (All Modules)A. Repair Order & Operation Module (Most Critical)Purpose: Manage full job lifecycle from booking to delivery.Key Admin Workflows:
Customer & Vehicle Management
Create / Edit Customer (Customer Number, First Name, Second Name, Mobile, WhatsApp (same as mobile checkbox), Email, Type: Individual/Corporate/Fleet, Status, Notes, Tags)
Create / Edit Vehicle (Chassis must be 17 characters, Plate Number, Manufacturer dropdown, Model dropdown based on manufacturer, Year, Registration Date)
Link multiple vehicles to one customer
Smart registration: Scan VIN / Registration card to auto-fill
Duplicate detection (phone / plate)

Booking
Create booking by searching customer or vehicle
Select Date, Time, Advisor
Generate unique Booking Number
Customer can also book via mobile app + barcode

Convert Booking → Repair Order
Confirm customer presence
Select payment type: Cash / Credit / Internal / Service Contract / Workshop / Back Job
Mark “Customer Waiting” (Priority tag)

Create Repair Order (Job Card)
For walk-in customers
Add Labor lines + Parts lines (search by Part Number or Name)
Apply Discount %
Job Card must show Creator Name
Statuses: Not Started → Ongoing → Waiting for Parts → Waiting for Approval → Ready for Delivery → Delivered

Estimation
Create Estimation (Labor + Parts + Discount)
Share via WhatsApp / Email / SMS with digital signature link
Customer can Approve / Deny remotely
On approval → auto convert to Repair Order
Record who created the estimation

Inspection Report
3 levels: Required Replace / Replace Next Time / Good Condition
Attach Photos + Videos + Comments
Add Customer Complaints
Electronic signature
Share with customer

Service Package / Contract
Create customizable Service Packages (Parts + Labor + Consumables + Discount + Price)
Service Contracts (fixed amount for multiple services – limited by number of services / time / KM)

Technician Assignment & Tracking
Assign technician(s)
Start / End time tracking
Clock-in / Clock-out
Productivity & Efficiency calculation
Technician Calendar (who is working / idle)
WIP Popup when opening same vehicle again

Other Important Features
Vehicle History (all previous job cards, invoices, contracts)
Gate Pass generation (with issuer name)
Service Reminder (based on months)
Upsell / Cross-sell suggestions based on KM / months
Digital Vehicle Check-in & Handover (photos of existing condition)
Duplicate Repair Warning
Saved Vehicle Preferences (e.g. “Do not wash”, “Contact before road test”)
Shortcuts (custom filters)
Workflow Dashboard (vehicles by status + % complete)
Mechanic Availability Dashboard
AI assistance for reports / job creation

Reports needed:
Job Card Status
Service Advisor performance (WIP, Sales vs Target, Upselling, Rejected estimates)
Technician Productivity, Efficiency, Back Jobs
Customer History (spending, profits, repeat issues, NPS)
Controller / Foreman reports (WIP, Job Aging, Utilization, Idle rate)
Manager reports (Total Sales, Labor/Parts Revenue, Gross Profit, Margins, Unpaid Invoices, Workshop performance)
B. Purchase & Parts Inventory ModuleAdmin Features:
Create Spare Part (Name, Description, Part Number, Purchase Price, Profit % or Amount, Selling Price, Supplier, Min Reorder Qty, Quantity)
Issue Parts to Repair Order (two scenarios: direct issue or from inventory with availability check + auto stock deduction + Requisition Slip)
Create Sales Order & Purchase Order
Supplier Profile (Name, Cash/Credit, Credit Limit, Pending amount)
Low-stock alerts & Reorder points
Multi-location stock (Store, Bay, Van)
FIFO cost tracking
Stock Adjustments, Transfers, Purchase Return, Parts Return
External Counter Sales
Batch / Serial tracking
Damaged / Expired stock handling
GST / VAT / Tax configuration
Stock Valuation reports
Parts usage per Job Card
C. Accounting ModuleAdmin Features:
Auto-post invoices from Repair Orders (Labor + Parts)
Manual invoices (parts-only / walk-in)
Payment collection (Cash, Card, Transfer, Online)
Partial / Advance payments + Payment allocation
Receipt generation (WhatsApp / Email / SMS / Print)
Chart of Accounts (predefined + custom)
General Ledger (auto posting + manual journals)
VAT / GST (configurable, separate on Labor & Parts)
Purchases & Supplier Accounting
Expense Management (with receipts + approval)
Cash & Bank Management + Daily closing + Reconciliation
Customer Ledger + Aging + Credit Limits
Mechanic & Labor Cost Accounting
Financial Reports: P&L, Balance Sheet, Cash Flow, Trial Balance, COGS, AR Aging, Tax Summary, Job Card Profit, Supplier Statement
Period locking
E-Invoicing support (KSA)
Multi-garage consolidated reporting
D. Human Resource ModuleAdmin Features:
Employee Profile (Name, Role, Department, Employment Type, Joining Date, Documents, Visa, Certifications)
License & Visa expiry alerts
Organizational Chart
Recruitment / ATS (optional – job posting, applicant tracking, resume parsing, interview scheduling, offer letter)
Onboarding workflow (Documents → System Access → Tool Assignment → Training)
Offboarding (Asset Return → Final Settlement → Access Deactivation → Exit Interview)
Attendance (Clock-in/out, integrate with punching machine, Overtime, Shifts)
Leave Management (types + approval workflow)
Payroll (Salary structure, Overtime, Incentives, Commission, Deductions, Payslips, Gratuity)
Performance Management (KPIs for Mechanics, Advisors, Controllers)
Compensation & Benefits
Disciplinary & Compliance
Employee Self-Service Portal
HR Reports (Headcount, Attrition, Attendance, Payroll Cost, Productivity vs Cost)
E. CRM & Marketing ModuleAdmin Features:
Complete Customer 360° Profile (all vehicles, visits, invoices, warranties, complaints)
Customer-wise Sales & Profitability
Automated Next Service Reminders
Post-service Feedback / NPS survey + Google Review link
Customer Segmentation & Groups
Bulk Campaigns (WhatsApp / SMS / Email) with attachments
Customized Offers & Discounts
Loyalty Points system
Corporate / Fleet Contracts (creation, vehicle linking, usage tracking, billing, renewal alerts)
Lead & Opportunity Management
Appointments & Follow-ups
CRM Reports (New vs Returning, Top customers, Inactive, Campaign effectiveness, Churn risk)
5. Cross-Cutting Admin Requirements
Role-Based Access Control with fine-grained permissions
Full Audit Logs for sensitive actions
Real-time updates via WebSockets
Push notifications
Multi-language (English + Arabic) with proper locale (date, number, currency)
Multi-currency support
Responsive design (Desktop + Tablet)
Shortcuts / Saved filters
AI assistance for creating reports, job cards, bookings etc.
Strong data protection (encryption, secure coding, backups)
6. Recommended Folder Structure (Admin Frontend)textsrc/
├── modules/
│   ├── auth/
│   ├── dashboard/
│   ├── customers/
│   ├── vehicles/
│   ├── bookings/
│   ├── repair-orders/
│   ├── estimations/
│   ├── inspections/
│   ├── parts/
│   ├── purchases/
│   ├── accounting/
│   ├── hr/
│   ├── crm/
│   └── reports/
├── shared/
│   ├── components/
│   ├── hooks/
│   ├── stores/
│   ├── api/
│   └── utils/
└── layouts/7. How to Use This DocumentFeed this entire document as context to any AI coding tool.

Instruct the AI:“You are building the Admin Panel of a Workshop Management System. Use the complete RAG document provided. Focus only on Admin (React.js) side for now. Follow all functionalities exactly as described. Start with authentication + dashboard + Repair Order module.”
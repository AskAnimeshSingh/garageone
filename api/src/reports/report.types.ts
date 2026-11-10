export type ReportModule =
  | 'operations'
  | 'parts'
  | 'accounting'
  | 'hr'
  | 'crm';

export type ReportType =
  | 'job_status'
  | 'wip_aging'
  | 'advisor_performance'
  | 'technician_productivity'
  | 'stock_valuation'
  | 'low_stock'
  | 'parts_usage'
  | 'sales_summary'
  | 'unpaid_invoices'
  | 'ar_aging'
  | 'tax_summary'
  | 'job_profit'
  | 'hr_headcount'
  | 'hr_attendance'
  | 'hr_leave'
  | 'crm_customers'
  | 'crm_top_customers'
  | 'crm_inactive'
  | 'crm_campaigns'
  | 'crm_leads';

export type ReportFilterKey =
  | 'dateFrom'
  | 'dateTo'
  | 'status'
  | 'advisorName'
  | 'serviceType'
  | 'paymentType'
  | 'location'
  | 'department'
  | 'channel'
  | 'invoiceStatus'
  | 'customerStatus'
  | 'stage';

export type ReportColumn = {
  key: string;
  label: string;
  align?: 'left' | 'right';
};

export type ReportRow = Record<string, string | number | boolean | null | undefined>;

export type ReportSummaryItem = {
  label: string;
  value: string | number;
};

export type ReportResult = {
  type: ReportType;
  module: ReportModule;
  title: string;
  generatedAt: string;
  filtersApplied: Record<string, string>;
  columns: ReportColumn[];
  rows: ReportRow[];
  summary: ReportSummaryItem[];
};

export type ReportDefinition = {
  type: ReportType;
  module: ReportModule;
  title: string;
  description: string;
  filters: ReportFilterKey[];
};

export const REPORT_CATALOG: ReportDefinition[] = [
  {
    type: 'job_status',
    module: 'operations',
    title: 'Job Card Status',
    description: 'Count of repair orders by job card status.',
    filters: ['dateFrom', 'dateTo', 'status', 'advisorName', 'serviceType'],
  },
  {
    type: 'wip_aging',
    module: 'operations',
    title: 'WIP / Job Aging',
    description: 'Open repair orders with days open and promised delivery.',
    filters: ['dateFrom', 'dateTo', 'status', 'advisorName', 'serviceType'],
  },
  {
    type: 'advisor_performance',
    module: 'operations',
    title: 'Service Advisor Performance',
    description: 'RO volume, estimations approved/denied, and sales contribution.',
    filters: ['dateFrom', 'dateTo', 'advisorName'],
  },
  {
    type: 'technician_productivity',
    module: 'operations',
    title: 'Technician Productivity',
    description: 'Technician status, specialty, and current workload.',
    filters: ['status'],
  },
  {
    type: 'stock_valuation',
    module: 'parts',
    title: 'Stock Valuation',
    description: 'On-hand quantity, cost, selling value, and margin by SKU.',
    filters: ['location'],
  },
  {
    type: 'low_stock',
    module: 'parts',
    title: 'Low Stock / Reorder',
    description: 'Parts at or below minimum reorder quantity.',
    filters: ['location'],
  },
  {
    type: 'parts_usage',
    module: 'parts',
    title: 'Parts Usage per Job',
    description: 'Parts issued to repair orders in the selected period.',
    filters: ['dateFrom', 'dateTo'],
  },
  {
    type: 'sales_summary',
    module: 'accounting',
    title: 'Sales Summary',
    description: 'Labor, parts, tax, discounts, and invoice totals.',
    filters: ['dateFrom', 'dateTo', 'invoiceStatus', 'paymentType'],
  },
  {
    type: 'unpaid_invoices',
    module: 'accounting',
    title: 'Unpaid Invoices',
    description: 'Outstanding receivables by invoice.',
    filters: ['dateFrom', 'dateTo', 'invoiceStatus'],
  },
  {
    type: 'ar_aging',
    module: 'accounting',
    title: 'AR Aging',
    description: 'Receivables aged by 0–30 / 31–60 / 61–90 / 90+ days.',
    filters: ['dateFrom', 'dateTo'],
  },
  {
    type: 'tax_summary',
    module: 'accounting',
    title: 'Tax Summary',
    description: 'Tax collected by invoice in the period.',
    filters: ['dateFrom', 'dateTo', 'invoiceStatus'],
  },
  {
    type: 'job_profit',
    module: 'accounting',
    title: 'Job Card Profit',
    description: 'Labor vs parts revenue and estimated gross per RO.',
    filters: ['dateFrom', 'dateTo', 'advisorName', 'serviceType'],
  },
  {
    type: 'hr_headcount',
    module: 'hr',
    title: 'HR Headcount',
    description: 'Employees by department, role, and employment type.',
    filters: ['department', 'status'],
  },
  {
    type: 'hr_attendance',
    module: 'hr',
    title: 'Attendance',
    description: 'Clock-in/out and overtime for the period.',
    filters: ['dateFrom', 'dateTo', 'department'],
  },
  {
    type: 'hr_leave',
    module: 'hr',
    title: 'Leave Requests',
    description: 'Leave requests by type and approval status.',
    filters: ['dateFrom', 'dateTo', 'status', 'department'],
  },
  {
    type: 'crm_customers',
    module: 'crm',
    title: 'Customer Activity',
    description: 'Customers with visit counts and lifetime spend.',
    filters: ['dateFrom', 'dateTo', 'customerStatus'],
  },
  {
    type: 'crm_top_customers',
    module: 'crm',
    title: 'Top Customers',
    description: 'Highest-spending customers in the period.',
    filters: ['dateFrom', 'dateTo'],
  },
  {
    type: 'crm_inactive',
    module: 'crm',
    title: 'Inactive / Churn Risk',
    description: 'Customers with no recent visits or inactive status.',
    filters: ['dateFrom', 'dateTo', 'customerStatus'],
  },
  {
    type: 'crm_campaigns',
    module: 'crm',
    title: 'Campaign Effectiveness',
    description: 'Campaigns by channel, audience, and send volume.',
    filters: ['dateFrom', 'dateTo', 'channel'],
  },
  {
    type: 'crm_leads',
    module: 'crm',
    title: 'Leads Pipeline',
    description: 'Leads by stage, source, and expected value.',
    filters: ['dateFrom', 'dateTo', 'stage'],
  },
];

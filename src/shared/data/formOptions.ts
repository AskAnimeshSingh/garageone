export const SERVICE_TYPE_OPTIONS = [
  { value: 'general', label: 'General repair' },
  { value: 'periodic', label: 'Periodic / routine service' },
  { value: 'mechanical', label: 'Mechanical' },
  { value: 'electrical', label: 'Electrical' },
  { value: 'ac', label: 'A/C & cooling' },
  { value: 'body', label: 'Body / paint' },
  { value: 'tires', label: 'Tires & alignment' },
  { value: 'diagnostics', label: 'Diagnostics' },
  { value: 'warranty', label: 'Warranty' },
  { value: 'recall', label: 'Recall / campaign' },
]

export const PRIORITY_OPTIONS = [
  { value: 'low', label: 'Low' },
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
]

export const FUEL_LEVEL_OPTIONS = [
  { value: '', label: 'Not recorded' },
  { value: 'E', label: 'Empty' },
  { value: '1/4', label: '1/4' },
  { value: '1/2', label: '1/2' },
  { value: '3/4', label: '3/4' },
  { value: 'F', label: 'Full' },
]

export const FUEL_TYPE_OPTIONS = [
  { value: '', label: 'Select…' },
  { value: 'petrol', label: 'Petrol' },
  { value: 'diesel', label: 'Diesel' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'electric', label: 'Electric' },
  { value: 'lpg', label: 'LPG' },
]

export const TRANSMISSION_OPTIONS = [
  { value: '', label: 'Select…' },
  { value: 'automatic', label: 'Automatic' },
  { value: 'manual', label: 'Manual' },
  { value: 'cvt', label: 'CVT' },
  { value: 'dct', label: 'DCT' },
]

export const BOOKING_SOURCE_OPTIONS = [
  { value: 'phone', label: 'Phone' },
  { value: 'walk-in', label: 'Walk-in' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'app', label: 'Mobile app' },
  { value: 'website', label: 'Website' },
  { value: 'fleet', label: 'Fleet desk' },
]

export const CUSTOMER_SOURCE_OPTIONS = [
  { value: 'walk-in', label: 'Walk-in' },
  { value: 'referral', label: 'Referral' },
  { value: 'campaign', label: 'Campaign' },
  { value: 'fleet', label: 'Fleet contract' },
  { value: 'online', label: 'Online' },
  { value: 'partner', label: 'Partner garage' },
]

export const CONTACT_CHANNEL_OPTIONS = [
  { value: 'mobile', label: 'Mobile call' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'email', label: 'Email' },
  { value: 'sms', label: 'SMS' },
]

export const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'ar', label: 'Arabic' },
]

export const LABOR_CATEGORY_OPTIONS = [
  { value: '', label: 'Select category…' },
  { value: 'engine', label: 'Engine' },
  { value: 'brakes', label: 'Brakes' },
  { value: 'suspension', label: 'Suspension' },
  { value: 'electrical', label: 'Electrical' },
  { value: 'ac', label: 'A/C' },
  { value: 'transmission', label: 'Transmission' },
  { value: 'body', label: 'Body' },
  { value: 'diagnostics', label: 'Diagnostics' },
  { value: 'routine', label: 'Routine service' },
  { value: 'other', label: 'Other' },
]

export const PART_CATEGORY_OPTIONS = [
  { value: '', label: 'Select…' },
  { value: 'filters', label: 'Filters' },
  { value: 'oils', label: 'Oils & fluids' },
  { value: 'brakes', label: 'Brakes' },
  { value: 'electrical', label: 'Electrical' },
  { value: 'engine', label: 'Engine parts' },
  { value: 'body', label: 'Body' },
  { value: 'tires', label: 'Tires' },
  { value: 'consumables', label: 'Consumables' },
  { value: 'other', label: 'Other' },
]

export const STOCK_LOCATION_OPTIONS = [
  { value: 'STORE', label: 'Main store' },
  { value: 'BAY', label: 'Bay / workshop' },
  { value: 'VAN', label: 'Mobile van' },
  { value: 'QUARANTINE', label: 'Damaged / quarantine' },
]

export const INVOICE_TYPE_OPTIONS = [
  { value: 'service', label: 'Service (from RO)' },
  { value: 'parts_only', label: 'Parts only' },
  { value: 'walk_in', label: 'Walk-in / counter' },
  { value: 'fleet', label: 'Fleet / contract' },
]

export const PAYMENT_METHOD_OPTIONS = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'transfer', label: 'Bank transfer' },
  { value: 'online', label: 'Online' },
]

export const LEAD_SOURCE_OPTIONS = [
  { value: 'walk-in', label: 'Walk-in' },
  { value: 'phone', label: 'Phone' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'website', label: 'Website' },
  { value: 'referral', label: 'Referral' },
  { value: 'campaign', label: 'Campaign' },
]

export const LEAD_STAGE_OPTIONS = [
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'proposal', label: 'Proposal / estimate' },
  { value: 'won', label: 'Won' },
  { value: 'lost', label: 'Lost' },
]

export const EMPLOYMENT_TYPE_OPTIONS = [
  { value: 'full_time', label: 'Full-time' },
  { value: 'part_time', label: 'Part-time' },
  { value: 'contract', label: 'Contract' },
]

export const LEAVE_TYPE_OPTIONS = [
  { value: 'annual', label: 'Annual' },
  { value: 'sick', label: 'Sick' },
  { value: 'emergency', label: 'Emergency' },
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'other', label: 'Other' },
]

export const CAMPAIGN_CHANNEL_OPTIONS = [
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'sms', label: 'SMS' },
  { value: 'email', label: 'Email' },
]

export const PREFERENCE_PRESETS = [
  'Do not wash',
  'Contact before road test',
  'Keep old parts',
  'No test drive on highway',
  'Customer waiting lounge',
]

export type CustomerJwtTyp = 'customer_access' | 'customer_refresh' | 'customer_register' | 'customer_reset';

export interface CustomerAccessPayload {
  sub: string;
  typ: 'customer_access';
  tenantId: string;
  branchId: string;
  customerId: string;
  mobile: string;
}

export interface CustomerRefreshPayload {
  sub: string;
  typ: 'customer_refresh';
  tid: string; // refresh token row id
}

export interface CustomerRegisterPayload {
  typ: 'customer_register';
  tenantId: string;
  branchId: string;
  mobile: string;
}

export interface CustomerResetPayload {
  typ: 'customer_reset';
  accountId: string;
  mobile: string;
}

export interface RequestCustomerUser {
  accountId: string;
  tenantId: string;
  branchId: string;
  customerId: string;
  mobile: string;
  email: string;
  preferredLanguage: string;
}

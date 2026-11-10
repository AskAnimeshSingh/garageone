import type { Customer, CustomerAccount } from '@prisma/client';

export function mapCustomerAuthUser(
  account: CustomerAccount,
  customer: Customer,
) {
  return {
    accountId: account.id,
    customerId: customer.id,
    tenantId: account.tenantId,
    branchId: account.branchId,
    mobile: account.mobile,
    email: account.email || customer.email || null,
    preferredLanguage: account.preferredLanguage,
    status: account.status.toLowerCase(),
    customer: {
      id: customer.id,
      customerNumber: customer.customerNumber,
      firstName: customer.firstName,
      secondName: customer.secondName,
      mobile: customer.mobile,
      whatsapp: customer.whatsapp,
      email: customer.email,
      preferredLanguage: customer.preferredLanguage,
      branchId: customer.branchId,
    },
  };
}

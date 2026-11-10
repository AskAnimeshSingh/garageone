import { applyDecorators, SetMetadata } from '@nestjs/common';
import { Public } from '../../../common/decorators/public.decorator';

/** Skip staff JWT guard; route is for Customer App (may still use CustomerJwtAuthGuard). */
export const IS_CUSTOMER_ROUTE = 'isCustomerRoute';
export const CustomerRoute = () =>
  applyDecorators(Public(), SetMetadata(IS_CUSTOMER_ROUTE, true));

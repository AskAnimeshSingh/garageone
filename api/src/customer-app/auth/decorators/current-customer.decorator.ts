import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { RequestCustomerUser } from '../../common/customer-auth.types';

export const CurrentCustomer = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): RequestCustomerUser => {
    const req = ctx.switchToHttp().getRequest<{ user: RequestCustomerUser }>();
    return req.user;
  },
);

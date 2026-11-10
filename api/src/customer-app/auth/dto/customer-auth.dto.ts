import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class ResolveTenantDto {
  /** Preferred: branch code e.g. RYD-01 */
  @IsOptional()
  @IsString()
  branchCode?: string;

  @IsOptional()
  @IsString()
  branchId?: string;

  @IsOptional()
  @IsString()
  tenantId?: string;
}

export class RequestOtpDto extends ResolveTenantDto {
  @IsString()
  mobile!: string;

  @IsIn(['login', 'register', 'reset_password'])
  purpose!: 'login' | 'register' | 'reset_password';
}

export class VerifyOtpDto extends ResolveTenantDto {
  @IsString()
  mobile!: string;

  @IsString()
  @MinLength(4)
  code!: string;

  @IsIn(['login', 'register', 'reset_password'])
  purpose!: 'login' | 'register' | 'reset_password';

  @IsOptional()
  @IsString()
  platform?: string;

  @IsOptional()
  @IsString()
  deviceName?: string;

  @IsOptional()
  @IsString()
  appVersion?: string;

  @IsOptional()
  @IsString()
  pushToken?: string;
}

export class RegisterDto {
  /** From verify-otp when purpose=register */
  @IsString()
  registrationToken!: string;

  @IsString()
  @MinLength(1)
  firstName!: string;

  @IsString()
  @MinLength(1)
  secondName!: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;

  @IsOptional()
  @IsString()
  whatsapp?: string;

  @IsOptional()
  @IsIn(['en', 'ar'])
  preferredLanguage?: string;

  @IsOptional()
  @IsString()
  platform?: string;

  @IsOptional()
  @IsString()
  deviceName?: string;

  @IsOptional()
  @IsString()
  appVersion?: string;

  @IsOptional()
  @IsString()
  pushToken?: string;
}

export class LoginDto extends ResolveTenantDto {
  /** Mobile or email */
  @IsString()
  identifier!: string;

  @IsString()
  @MinLength(6)
  password!: string;

  @IsOptional()
  @IsString()
  platform?: string;

  @IsOptional()
  @IsString()
  deviceName?: string;

  @IsOptional()
  @IsString()
  appVersion?: string;

  @IsOptional()
  @IsString()
  pushToken?: string;
}

export class ForgotPasswordDto extends ResolveTenantDto {
  @IsString()
  mobile!: string;
}

export class ResetPasswordDto {
  /** From verify-otp when purpose=reset_password */
  @IsString()
  resetToken!: string;

  @IsString()
  @MinLength(6)
  newPassword!: string;
}

export class RefreshDto {
  @IsString()
  refreshToken!: string;
}

export class ChangePasswordDto {
  @ValidateIf((o: ChangePasswordDto) => Boolean(o.currentPassword))
  @IsString()
  @MinLength(6)
  currentPassword?: string;

  @IsString()
  @MinLength(6)
  newPassword!: string;
}

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  firstName?: string;

  @IsOptional()
  @IsString()
  secondName?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsIn(['en', 'ar'])
  preferredLanguage?: string;
}

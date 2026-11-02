import { IsString, Length } from 'class-validator';

export class TotpDto {
  @IsString()
  @Length(6, 8)
  totp!: string;
}

import {
    IsEmail,
    IsOptional,
    IsString,
    Matches,
    MaxLength,
} from 'class-validator';
import { PHONE_PATTERN } from '../../common/phone.utils.js';

export class UpdateUserDto {
    @IsOptional()
    @IsString()
    @MaxLength(100)
    full_name?: string;

    @IsOptional()
    @IsEmail()
    @MaxLength(100)
    email?: string;

    @IsOptional()
    @Matches(PHONE_PATTERN, { message: 'phone must be a valid phone number' })
    phone?: string | null;

    @IsOptional()
    @Matches(/^[A-Z]{3}$/, { message: 'default_currency must be a 3-letter code, e.g. UAH' })
    default_currency?: string;
}

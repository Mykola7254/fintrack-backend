import { IsEmail, IsNotEmpty, IsString, Matches, ValidateIf } from 'class-validator';
import { PHONE_PATTERN } from '../../common/phone.utils.js';

// Вхід за email або за телефоном (поле «Email або телефон» на екрані входу).
// Кожне передане поле валідується; якщо не передано жодного — помилка для обох
export class LoginDto {
    @ValidateIf((dto: LoginDto) => dto.email !== undefined || dto.phone === undefined)
    @IsString()
    @IsEmail()
    email?: string;

    @ValidateIf((dto: LoginDto) => dto.phone !== undefined || dto.email === undefined)
    @IsString()
    @Matches(PHONE_PATTERN, { message: 'phone must be a valid phone number' })
    phone?: string;

    @IsString()
    @IsNotEmpty()
    password: string;
}

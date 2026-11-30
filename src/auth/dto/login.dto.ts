import { IsEmail, IsNotEmpty, Matches, ValidateIf } from 'class-validator';

// Вхід за email або за телефоном (поле «Email або телефон» на екрані входу)
export class LoginDto {
    @ValidateIf((dto: LoginDto) => dto.phone === undefined)
    @IsEmail()
    email?: string;

    @ValidateIf((dto: LoginDto) => dto.email === undefined)
    @Matches(/^\+?[0-9 ()-]{7,20}$/, { message: 'phone must be a valid phone number' })
    phone?: string;

    @IsNotEmpty()
    password: string;
}

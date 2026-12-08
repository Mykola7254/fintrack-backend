import { IsEmail, IsString, Matches, MinLength } from 'class-validator';

export class ResetPasswordDto {
    @IsEmail()
    email: string;

    @Matches(/^\d{6}$/, { message: 'code must be 6 digits' })
    code: string;

    @IsString()
    @MinLength(6)
    new_password: string;
}

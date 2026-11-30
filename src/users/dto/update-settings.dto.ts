import { IsBoolean, IsIn, IsOptional } from 'class-validator';
import { THEMES, type Theme } from '../entities/user-settings.entity.js';

export class UpdateSettingsDto {
    @IsOptional()
    @IsIn(THEMES)
    theme?: Theme;

    @IsOptional()
    @IsBoolean()
    push_notifications?: boolean;

    @IsOptional()
    @IsBoolean()
    biometric_enabled?: boolean;
}

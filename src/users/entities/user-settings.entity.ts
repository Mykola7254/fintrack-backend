import { Column, Entity, PrimaryColumn } from 'typeorm';

export const THEMES = ['light', 'dark', 'system'] as const;
export type Theme = (typeof THEMES)[number];

@Entity('user_settings')
export class UserSettings {
    @PrimaryColumn()
    user_id: number;

    @Column({ type: 'enum', enum: THEMES, default: 'system' })
    theme: Theme;

    @Column({ default: true })
    push_notifications: boolean;

    @Column({ default: false })
    biometric_enabled: boolean;
}

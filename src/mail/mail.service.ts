import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';

@Injectable()
export class MailService {
    private readonly logger = new Logger(MailService.name);
    private readonly transporter: Transporter | null;

    constructor(private readonly configService: ConfigService) {
        const host = configService.get<string>('SMTP_HOST');

        this.transporter = host
            ? nodemailer.createTransport({
                  host,
                  port: Number(configService.get<string>('SMTP_PORT', '587')),
                  secure: configService.get<string>('SMTP_SECURE') === 'true',
                  auth: {
                      user: configService.get<string>('SMTP_USER'),
                      pass: configService.get<string>('SMTP_PASSWORD'),
                  },
              })
            : null;
    }

    async sendPasswordResetCode(
        email: string,
        name: string,
        code: string,
        ttlMinutes: number,
    ): Promise<void> {
        // Без SMTP (локальна розробка) код виводиться в консоль сервера
        if (!this.transporter) {
            if (this.configService.get<string>('NODE_ENV') !== 'production') {
                this.logger.warn(`Password reset code for ${email}: ${code}`);
            } else {
                this.logger.error('SMTP is not configured, reset code was not sent');
            }
            return;
        }

        await this.transporter.sendMail({
            from: this.configService.get<string>(
                'SMTP_FROM',
                'FinTrack <no-reply@fintrack.app>',
            ),
            to: email,
            subject: 'FinTrack — код для відновлення пароля',
            text: `Привіт, ${name}!\n\nТвій код для відновлення пароля: ${code}\nКод дійсний ${ttlMinutes} хвилин.\n\nЯкщо це був не ти, просто проігноруй цей лист.`,
        });
    }
}

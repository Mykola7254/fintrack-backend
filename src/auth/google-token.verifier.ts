import {
    Injectable,
    ServiceUnavailableException,
    UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';

export interface GoogleProfile {
    email: string;
    name?: string;
}

@Injectable()
export class GoogleTokenVerifier {
    private readonly client = new OAuth2Client();

    constructor(private readonly configService: ConfigService) {}

    // GOOGLE_CLIENT_IDS — client id для Android / iOS / Web через кому
    async verify(idToken: string): Promise<GoogleProfile> {
        const audience = (this.configService.get<string>('GOOGLE_CLIENT_IDS') ?? '')
            .split(',')
            .map((id) => id.trim())
            .filter(Boolean);

        if (audience.length === 0) {
            throw new ServiceUnavailableException(
                'Google sign-in is not configured',
            );
        }

        try {
            const ticket = await this.client.verifyIdToken({ idToken, audience });
            const payload = ticket.getPayload();

            if (!payload?.email || !payload.email_verified) {
                throw new Error('Email is not verified');
            }

            return { email: payload.email, name: payload.name };
        } catch {
            throw new UnauthorizedException('Invalid Google token');
        }
    }
}

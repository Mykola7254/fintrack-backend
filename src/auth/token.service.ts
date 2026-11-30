import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { User } from '../users/entities/user.entity.js';

export interface JwtPayload {
    sub: number;
    email: string;
    ver: number;
}

@Injectable()
export class TokenService {
    constructor(private readonly jwtService: JwtService) {}

    async issue(user: User) {
        const payload: JwtPayload = {
            sub: user.id,
            email: user.email,
            ver: user.token_version,
        };

        return {
            access_token: await this.jwtService.signAsync(payload),
            user: {
                id: user.id,
                full_name: user.full_name,
                email: user.email,
            },
        };
    }
}

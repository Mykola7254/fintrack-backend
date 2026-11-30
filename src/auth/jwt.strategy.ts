import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { InjectRepository } from '@nestjs/typeorm';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Repository } from 'typeorm';

import { User } from '../users/entities/user.entity.js';
import { AuthUser } from './current-user.decorator.js';
import type { JwtPayload } from './token.service.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
    constructor(
        configService: ConfigService,
        @InjectRepository(User)
        private readonly userRepository: Repository<User>,
    ) {
        super({
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
            ignoreExpiration: false,
            secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
        });
    }

    // Користувач має існувати, а версія токена — збігатися з поточною
    async validate(payload: JwtPayload): Promise<AuthUser> {
        const user = await this.userRepository.findOne({
            where: { id: payload.sub },
            select: { id: true, token_version: true },
        });

        if (!user) {
            throw new UnauthorizedException('User no longer exists');
        }

        if ((payload.ver ?? 0) !== user.token_version) {
            throw new UnauthorizedException('Token has been revoked');
        }

        return { id: payload.sub, email: payload.email };
    }
}

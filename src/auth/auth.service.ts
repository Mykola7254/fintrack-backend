import {
    BadRequestException,
    ConflictException,
    Injectable,
    UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, MoreThan, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { randomBytes, randomInt } from 'node:crypto';

import { User } from '../users/entities/user.entity.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { GoogleLoginDto } from './dto/google-login.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { PasswordResetCode } from './entities/password-reset-code.entity.js';
import { GoogleTokenVerifier } from './google-token.verifier.js';
import { TokenService } from './token.service.js';
import { MailService } from '../mail/mail.service.js';
import { normalizePhone } from '../common/phone.utils.js';

const RESET_CODE_TTL_MINUTES = 15;
const RESET_CODE_MAX_ATTEMPTS = 5;
const RESET_CODES_PER_HOUR = 5;

@Injectable()
export class AuthService {
    constructor(
        @InjectRepository(User)
        private readonly userRepository: Repository<User>,
        @InjectRepository(PasswordResetCode)
        private readonly resetCodesRepository: Repository<PasswordResetCode>,
        private readonly tokenService: TokenService,
        private readonly mailService: MailService,
        private readonly googleVerifier: GoogleTokenVerifier,
    ) {}

    async register(registerDto: RegisterDto) {
        const { full_name, email, password } = registerDto;

        // Перевіряємо, чи вже існує користувач з таким email
        const existingUser = await this.userRepository.findOne({
            where: { email },
        });

        if (existingUser) {
            throw new ConflictException('User with this email already exists');
        }

        // Хешуємо пароль
        const password_hash = await bcrypt.hash(password, 10);

        // Створюємо користувача
        const user = this.userRepository.create({
            full_name,
            email,
            password_hash,
        });

        // Записуємо в MySQL
        const savedUser = await this.userRepository.save(user);

        return {
            id: savedUser.id,
            full_name: savedUser.full_name,
            email: savedUser.email,
            created_at: savedUser.created_at,
        };
    }
    async login(loginDto: LoginDto) {
        const { email, phone, password } = loginDto;

        if ((email === undefined) === (phone === undefined)) {
            throw new BadRequestException('Provide either email or phone');
        }

        // Шукаємо користувача за email або телефоном
        const user = await this.userRepository.findOne({
            where:
                email !== undefined
                    ? { email }
                    : { phone: normalizePhone(phone as string) },
        });

        if (!user) {
            throw new UnauthorizedException('Invalid login or password');
        }

        // Перевіряємо пароль
        const isPasswordValid = await bcrypt.compare(
            password,
            user.password_hash,
        );

        if (!isPasswordValid) {
            throw new UnauthorizedException('Invalid login or password');
        }

        return this.tokenService.issue(user);
    }

    async me(userId: number) {
        const user = await this.userRepository.findOne({
            where: { id: userId },
        });

        if (!user) {
            throw new UnauthorizedException('User not found');
        }

        return {
            id: user.id,
            full_name: user.full_name,
            email: user.email,
            phone: user.phone,
            default_currency: user.default_currency,
            created_at: user.created_at,
        };
    }

    // Робить недійсними всі видані токени користувача
    async logoutAll(userId: number) {
        await this.userRepository.increment({ id: userId }, 'token_version', 1);

        const user = await this.userRepository.findOneByOrFail({ id: userId });

        return this.tokenService.issue(user);
    }

    // Відповідь однакова незалежно від того, чи існує email
    async forgotPassword(forgotPasswordDto: ForgotPasswordDto) {
        const user = await this.userRepository.findOne({
            where: { email: forgotPasswordDto.email },
        });

        const recentCodes = user
            ? await this.resetCodesRepository.count({
                  where: {
                      user_id: user.id,
                      created_at: MoreThan(new Date(Date.now() - 60 * 60 * 1000)),
                  },
              })
            : 0;

        // Не більше RESET_CODES_PER_HOUR кодів на акаунт за годину
        if (user && recentCodes < RESET_CODES_PER_HOUR) {
            await this.resetCodesRepository.update(
                { user_id: user.id, used_at: IsNull() },
                { used_at: new Date() },
            );

            const code = String(randomInt(0, 1_000_000)).padStart(6, '0');

            await this.resetCodesRepository.save(
                this.resetCodesRepository.create({
                    user_id: user.id,
                    code_hash: await bcrypt.hash(code, 10),
                    expires_at: new Date(
                        Date.now() + RESET_CODE_TTL_MINUTES * 60 * 1000,
                    ),
                    used_at: null,
                }),
            );

            await this.mailService.sendPasswordResetCode(
                user.email,
                user.full_name,
                code,
                RESET_CODE_TTL_MINUTES,
            );
        }

        return {
            message:
                'If an account with this email exists, a reset code has been sent',
        };
    }

    async resetPassword(resetPasswordDto: ResetPasswordDto): Promise<void> {
        const invalid = new BadRequestException('Invalid or expired code');

        const user = await this.userRepository.findOne({
            where: { email: resetPasswordDto.email },
        });

        if (!user) {
            throw invalid;
        }

        const resetCode = await this.resetCodesRepository.findOne({
            where: {
                user_id: user.id,
                used_at: IsNull(),
                expires_at: MoreThan(new Date()),
            },
            order: { id: 'DESC' },
        });

        if (!resetCode) {
            throw invalid;
        }

        // Спробу резервуємо атомарно, тому паралельні запити не обходять ліміт
        const claimed = await this.resetCodesRepository
            .createQueryBuilder()
            .update(PasswordResetCode)
            .set({ attempts: () => 'attempts + 1' })
            .where('id = :id', { id: resetCode.id })
            .andWhere('attempts < :max', { max: RESET_CODE_MAX_ATTEMPTS })
            .andWhere('used_at IS NULL')
            .execute();

        if (!claimed.affected) {
            throw invalid;
        }

        const isCodeValid = await bcrypt.compare(
            resetPasswordDto.code,
            resetCode.code_hash,
        );

        if (!isCodeValid) {
            throw invalid;
        }

        const consumed = await this.resetCodesRepository.update(
            { id: resetCode.id, used_at: IsNull() },
            { used_at: new Date() },
        );

        if (!consumed.affected) {
            throw invalid;
        }

        user.password_hash = await bcrypt.hash(
            resetPasswordDto.new_password,
            10,
        );
        user.token_version += 1;

        await this.userRepository.save(user);
    }

    // Вхід через Google: Flutter передає id_token з google_sign_in
    async googleLogin(googleLoginDto: GoogleLoginDto) {
        const profile = await this.googleVerifier.verify(googleLoginDto.id_token);

        const linked = await this.userRepository.findOne({
            where: { google_sub: profile.sub },
        });

        if (linked) {
            return this.tokenService.issue(linked);
        }

        const existing = await this.userRepository.findOne({
            where: { email: profile.email },
        });

        // Email при реєстрації не підтверджується, тому при першій прив'язці Google
        // скидаємо пароль і всі сесії: акаунт, заздалегідь створений кимось іншим, втрачає доступ
        if (existing) {
            // Прив'язуємо тільки акаунт без Google; умова в UPDATE захищає від гонки
            const linked = await this.userRepository
                .createQueryBuilder()
                .update(User)
                .set({
                    google_sub: profile.sub,
                    password_hash: await this.randomPasswordHash(),
                    token_version: () => 'token_version + 1',
                })
                .where('id = :id', { id: existing.id })
                .andWhere('google_sub IS NULL')
                .execute();

            if (!linked.affected) {
                throw new ConflictException(
                    'This email is already linked to another Google account',
                );
            }

            return this.tokenService.issue(
                await this.userRepository.findOneByOrFail({ id: existing.id }),
            );
        }

        const created = await this.userRepository.save(
            this.userRepository.create({
                full_name: profile.name ?? profile.email.split('@')[0],
                email: profile.email,
                google_sub: profile.sub,
                token_version: 0,
                password_hash: await this.randomPasswordHash(),
            }),
        );

        return this.tokenService.issue(created);
    }

    private randomPasswordHash(): Promise<string> {
        return bcrypt.hash(randomBytes(32).toString('hex'), 10);
    }
}

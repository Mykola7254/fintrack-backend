import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
    UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { TokenService } from '../auth/token.service.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { UpdateSettingsDto } from './dto/update-settings.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { UserSettings } from './entities/user-settings.entity.js';
import { User } from './entities/user.entity.js';
import { definedOnly } from '../common/object.utils.js';
import { normalizePhone } from '../common/phone.utils.js';

@Injectable()
export class UsersService {
    constructor(
        @InjectRepository(User)
        private readonly usersRepository: Repository<User>,
        @InjectRepository(UserSettings)
        private readonly settingsRepository: Repository<UserSettings>,
        private readonly tokenService: TokenService,
    ) {}

    async findOne(id: number) {
        const user = await this.findUser(id);

        return this.toProfile(user);
    }

    async update(id: number, updateUserDto: UpdateUserDto) {
        const user = await this.findUser(id);

        if (updateUserDto.full_name !== undefined) {
            user.full_name = updateUserDto.full_name;
        }

        if (
            updateUserDto.email !== undefined &&
            updateUserDto.email !== user.email
        ) {
            const emailTaken = await this.usersRepository.exists({
                where: { email: updateUserDto.email },
            });

            if (emailTaken) {
                throw new ConflictException(
                    'User with this email already exists',
                );
            }

            user.email = updateUserDto.email;
        }

        if (updateUserDto.phone !== undefined) {
            const phone =
                updateUserDto.phone === null
                    ? null
                    : normalizePhone(updateUserDto.phone);

            if (phone !== null && phone !== user.phone) {
                const phoneTaken = await this.usersRepository.exists({
                    where: { phone },
                });

                if (phoneTaken) {
                    throw new ConflictException(
                        'User with this phone already exists',
                    );
                }
            }

            user.phone = phone;
        }

        if (updateUserDto.default_currency !== undefined) {
            user.default_currency = updateUserDto.default_currency;
        }

        const updatedUser = await this.usersRepository.save(user);

        return this.toProfile(updatedUser);
    }

    async changePassword(
        id: number,
        changePasswordDto: ChangePasswordDto,
    ) {
        const user = await this.findUser(id);

        const isPasswordValid = await bcrypt.compare(
            changePasswordDto.current_password,
            user.password_hash,
        );

        if (!isPasswordValid) {
            throw new UnauthorizedException('Current password is incorrect');
        }

        if (changePasswordDto.current_password === changePasswordDto.new_password) {
            throw new BadRequestException(
                'New password must differ from the current one',
            );
        }

        user.password_hash = await bcrypt.hash(
            changePasswordDto.new_password,
            10,
        );
        user.token_version += 1;

        await this.usersRepository.save(user);

        // Старі токени вже недійсні — повертаємо новий для поточного пристрою
        return this.tokenService.issue(user);
    }

    // Якщо налаштувань ще немає — повертаємо значення за замовчуванням
    async getSettings(id: number): Promise<UserSettings> {
        const settings = await this.settingsRepository.findOne({
            where: { user_id: id },
        });

        return (
            settings ??
            this.settingsRepository.create({
                user_id: id,
                theme: 'system',
                push_notifications: true,
                biometric_enabled: false,
            })
        );
    }

    async updateSettings(
        id: number,
        updateSettingsDto: UpdateSettingsDto,
    ): Promise<UserSettings> {
        const settings = await this.getSettings(id);

        Object.assign(settings, definedOnly(updateSettingsDto));

        return this.settingsRepository.save(settings);
    }

    async remove(id: number): Promise<void> {
        await this.findUser(id);

        await this.usersRepository.delete(id);
    }

    private async findUser(id: number): Promise<User> {
        const user = await this.usersRepository.findOne({
            where: { id },
        });

        if (!user) {
            throw new NotFoundException('User not found');
        }

        return user;
    }

    private toProfile(user: User) {
        return {
            id: user.id,
            full_name: user.full_name,
            email: user.email,
            phone: user.phone,
            default_currency: user.default_currency,
            created_at: user.created_at,
        };
    }
}

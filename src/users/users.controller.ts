import { Body, Controller, Delete, Get, HttpCode, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { UsersService } from './users.service.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { UpdateSettingsDto } from './dto/update-settings.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { type AuthUser, CurrentUser } from '../auth/current-user.decorator.js';

@ApiTags('Users')
@Controller('users')
export class UsersController {
    constructor(private readonly usersService: UsersService) {}

    @Get('me')
    findMe(@CurrentUser() user: AuthUser) {
        return this.usersService.findOne(user.id);
    }

    @Patch('me')
    updateMe(
        @CurrentUser() user: AuthUser,
        @Body() updateUserDto: UpdateUserDto,
    ) {
        return this.usersService.update(user.id, updateUserDto);
    }

    @Patch('me/password')
    @HttpCode(204)
    changePassword(
        @CurrentUser() user: AuthUser,
        @Body() changePasswordDto: ChangePasswordDto,
    ) {
        return this.usersService.changePassword(user.id, changePasswordDto);
    }

    @Get('me/settings')
    getSettings(@CurrentUser() user: AuthUser) {
        return this.usersService.getSettings(user.id);
    }

    @Patch('me/settings')
    updateSettings(
        @CurrentUser() user: AuthUser,
        @Body() updateSettingsDto: UpdateSettingsDto,
    ) {
        return this.usersService.updateSettings(user.id, updateSettingsDto);
    }

    @Delete('me')
    @HttpCode(204)
    removeMe(@CurrentUser() user: AuthUser) {
        return this.usersService.remove(user.id);
    }
}

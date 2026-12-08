import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { GoogleLoginDto } from './dto/google-login.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { Public } from './jwt-auth.guard.js';
import { type AuthUser, CurrentUser } from './current-user.decorator.js';

// Захист від перебору паролів і кодів: обмеження запитів з однієї IP за хвилину
const AUTH_THROTTLE = {
    default: {
        limit: () => Number(process.env.AUTH_THROTTLE_LIMIT ?? 10),
        ttl: 60_000,
    },
};

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
    constructor(private readonly authService: AuthService) {}

    @Public()
    @Throttle(AUTH_THROTTLE)
    @Post('register')
    register(@Body() registerDto: RegisterDto) {
        return this.authService.register(registerDto);
    }

    @Public()
    @Throttle(AUTH_THROTTLE)
    @Post('login')
    login(@Body() loginDto: LoginDto) {
        return this.authService.login(loginDto);
    }

    @Public()
    @Throttle(AUTH_THROTTLE)
    @Post('google')
    googleLogin(@Body() googleLoginDto: GoogleLoginDto) {
        return this.authService.googleLogin(googleLoginDto);
    }

    @Public()
    @Throttle(AUTH_THROTTLE)
    @Post('forgot-password')
    @HttpCode(200)
    forgotPassword(@Body() forgotPasswordDto: ForgotPasswordDto) {
        return this.authService.forgotPassword(forgotPasswordDto);
    }

    @Public()
    @Throttle(AUTH_THROTTLE)
    @Post('reset-password')
    @HttpCode(204)
    resetPassword(@Body() resetPasswordDto: ResetPasswordDto) {
        return this.authService.resetPassword(resetPasswordDto);
    }

    @Get('me')
    me(@CurrentUser() user: AuthUser) {
        return this.authService.me(user.id);
    }

    @Post('logout-all')
    @HttpCode(200)
    logoutAll(@CurrentUser() user: AuthUser) {
        return this.authService.logoutAll(user.id);
    }
}

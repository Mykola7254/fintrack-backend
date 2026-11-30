import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AuthService } from './auth.service.js';
import { User } from '../users/entities/user.entity.js';
import { MailService } from '../mail/mail.service.js';
import { PasswordResetCode } from './entities/password-reset-code.entity.js';
import { GoogleTokenVerifier } from './google-token.verifier.js';
import { TokenService } from './token.service.js';

describe('AuthService', () => {
  let service: AuthService;
  let usersRepository: {
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let tokenService: { issue: ReturnType<typeof vi.fn> };
  let googleVerifier: { verify: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    usersRepository = {
      findOne: vi.fn(),
      create: vi.fn((data: object) => data),
      save: vi.fn(async (data: object) => ({ id: 10, ...data })),
    };
    tokenService = { issue: vi.fn(async () => ({ access_token: 'token' })) };
    googleVerifier = {
      verify: vi.fn(async () => ({
        sub: 'google-123',
        email: 'iryna@gmail.com',
        name: 'Ірина',
      })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: getRepositoryToken(User),
          useFactory: () => usersRepository,
        },
        {
          provide: getRepositoryToken(PasswordResetCode),
          useValue: {},
        },
        {
          provide: TokenService,
          useFactory: () => tokenService,
        },
        {
          provide: MailService,
          useValue: {},
        },
        {
          provide: GoogleTokenVerifier,
          useFactory: () => googleVerifier,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('logs in a user already linked to the Google account', async () => {
    const linked = { id: 1, email: 'iryna@gmail.com', google_sub: 'google-123' };
    usersRepository.findOne.mockResolvedValueOnce(linked);

    await service.googleLogin({ id_token: 'x' });

    expect(usersRepository.findOne).toHaveBeenCalledWith({
      where: { google_sub: 'google-123' },
    });
    expect(usersRepository.save).not.toHaveBeenCalled();
    expect(tokenService.issue).toHaveBeenCalledWith(linked);
  });

  it('links Google to an existing email account and revokes its password and sessions', async () => {
    const existing = {
      id: 1,
      email: 'iryna@gmail.com',
      google_sub: null,
      password_hash: 'old-hash',
      token_version: 3,
    };
    usersRepository.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(existing);

    await service.googleLogin({ id_token: 'x' });

    expect(usersRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 1,
        google_sub: 'google-123',
        token_version: 4,
      }),
    );
    expect(existing.password_hash).not.toBe('old-hash');
  });

  it('creates a new user on first Google sign-in', async () => {
    usersRepository.findOne.mockResolvedValue(null);

    await service.googleLogin({ id_token: 'x' });

    expect(usersRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'iryna@gmail.com',
        full_name: 'Ірина',
        google_sub: 'google-123',
        token_version: 0,
      }),
    );
    expect(tokenService.issue).toHaveBeenCalledWith(
      expect.objectContaining({ id: 10, email: 'iryna@gmail.com' }),
    );
  });
});

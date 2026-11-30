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
    findOneByOrFail: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    createQueryBuilder: ReturnType<typeof vi.fn>;
  };
  let linkUpdate: {
    update: ReturnType<typeof vi.fn>;
    set: ReturnType<typeof vi.fn>;
    where: ReturnType<typeof vi.fn>;
    andWhere: ReturnType<typeof vi.fn>;
    execute: ReturnType<typeof vi.fn>;
  };
  let tokenService: { issue: ReturnType<typeof vi.fn> };
  let googleVerifier: { verify: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    linkUpdate = {
      update: vi.fn(() => linkUpdate),
      set: vi.fn(() => linkUpdate),
      where: vi.fn(() => linkUpdate),
      andWhere: vi.fn(() => linkUpdate),
      execute: vi.fn(async () => ({ affected: 1 })),
    };
    usersRepository = {
      findOne: vi.fn(),
      findOneByOrFail: vi.fn(async ({ id }: { id: number }) => ({
        id,
        email: 'iryna@gmail.com',
        google_sub: 'google-123',
      })),
      create: vi.fn((data: object) => data),
      save: vi.fn(async (data: object) => ({ id: 10, ...data })),
      createQueryBuilder: vi.fn(() => linkUpdate),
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
    usersRepository.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 1, email: 'iryna@gmail.com', google_sub: null });

    await service.googleLogin({ id_token: 'x' });

    expect(linkUpdate.set).toHaveBeenCalledWith(
      expect.objectContaining({
        google_sub: 'google-123',
        password_hash: expect.any(String),
        token_version: expect.any(Function),
      }),
    );
    expect(linkUpdate.andWhere).toHaveBeenCalledWith('google_sub IS NULL');
    expect(tokenService.issue).toHaveBeenCalledWith(
      expect.objectContaining({ id: 1, google_sub: 'google-123' }),
    );
  });

  it('refuses to relink an email that belongs to another Google account', async () => {
    usersRepository.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 1, email: 'iryna@gmail.com', google_sub: 'other' });
    linkUpdate.execute.mockResolvedValueOnce({ affected: 0 });

    await expect(service.googleLogin({ id_token: 'x' })).rejects.toThrow(
      'already linked to another Google account',
    );
    expect(tokenService.issue).not.toHaveBeenCalled();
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

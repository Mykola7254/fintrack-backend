import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import compression from 'compression';
import helmet from 'helmet';
import { AppModule } from './app.module.js';

async function bootstrap(): Promise<void> {
    const app = await NestFactory.create(AppModule);

    const configService = app.get(ConfigService);
    const isProduction = configService.get<string>('NODE_ENV') === 'production';

    app.setGlobalPrefix('api');

    app.enableCors();

    // Заголовки безпеки; CSP вимкнено поза production, бо він блокує Swagger UI
    app.use(helmet({ contentSecurityPolicy: isProduction ? undefined : false }));

    // gzip для відповідей (списки транзакцій, аналітика)
    app.use(compression());

    app.enableShutdownHooks();

    app.useGlobalPipes(
        new ValidationPipe({
            whitelist: true,
            transform: true,
            forbidNonWhitelisted: true,
        }),
    );

    // Документація API: http://localhost:3000/api/docs (вимкнена в production)
    if (!isProduction) {
        const swaggerConfig = new DocumentBuilder()
            .setTitle('FinTrack API')
            .setDescription('Backend API для мобільного застосунку FinTrack')
            .setVersion('1.0')
            .addBearerAuth()
            .addSecurityRequirements('bearer')
            .build();

        SwaggerModule.setup(
            'api/docs',
            app,
            SwaggerModule.createDocument(app, swaggerConfig),
        );
    }

    const port = configService.get<number>('PORT', 3000);

    await app.listen(port);
}

await bootstrap();

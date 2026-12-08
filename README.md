# FinTrack Backend

REST API для мобільного застосунку FinTrack (облік доходів і витрат, бюджети, фінансові цілі, аналітика).

Стек: NestJS 12, TypeORM, MySQL 8, JWT, Swagger.

## Запуск

1. Встановити залежності:

   ```bash
   npm install
   ```

2. Створити `.env` на основі `.env.example` і заповнити підключення до MySQL та `JWT_SECRET`.

3. Підготувати базу даних: `init_schema.sql` і `seed_data.sql` з репозиторію БД, потім міграції з `database/migrations/` по порядку (див. [database/README.md](database/README.md)).

4. Запустити:

   ```bash
   npm run start:dev
   ```

API доступне на `http://localhost:3000/api`, документація Swagger — на `http://localhost:3000/api/docs` (поза production).

Для скану чеків, AI-помічника, підказки категорії і прогнозу потрібен ML-сервіс з репозиторію [FinTrack-ML-Part](https://github.com/darYna0000/FinTrack-ML-Part) (FastAPI + Ollama). Без нього ці ендпоінти повертають 503, решта API працює.

Тестовий користувач: `iryna@gmail.com` / `password123` (після оновлення хешу з `database/README.md`).

## Змінні середовища

| Змінна | Опис |
|---|---|
| `PORT` | порт сервера, за замовчуванням 3000 |
| `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE` | підключення до MySQL |
| `JWT_SECRET` | ключ для підпису токенів |
| `NODE_ENV` | `production` вимикає Swagger і вмикає CSP |
| `THROTTLE_LIMIT` | ліміт запитів з однієї IP за хвилину для всього API |
| `AUTH_THROTTLE_LIMIT` | ліміт для входу, реєстрації і відновлення пароля |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | пошта для кодів відновлення пароля; без `SMTP_HOST` код пишеться в консоль сервера (не в production) |
| `GOOGLE_CLIENT_IDS` | client id Google (Android, iOS, Web) через кому для входу через Google |
| `ML_SERVICE_URL` | адреса Python ML-сервісу (скан чеків, помічник, прогноз), за замовчуванням `http://localhost:8000` |

## Авторизація

Усі ендпоінти, крім реєстрації, входу і відновлення пароля, потребують заголовка:

```
Authorization: Bearer <access_token>
```

Токен діє 7 днів. Після зміни або відновлення пароля і після `logout-all` старі токени стають недійсними.

## Ендпоінти

### Auth
| Метод | Шлях | Опис |
|---|---|---|
| POST | `/api/auth/register` | реєстрація |
| POST | `/api/auth/login` | вхід за `email` або `phone` |
| POST | `/api/auth/google` | вхід через Google (`id_token`) |
| POST | `/api/auth/forgot-password` | надіслати код відновлення на пошту |
| POST | `/api/auth/reset-password` | новий пароль за кодом |
| GET | `/api/auth/me` | поточний користувач |
| POST | `/api/auth/logout-all` | вийти з усіх пристроїв |

### Профіль і налаштування
| Метод | Шлях | Опис |
|---|---|---|
| GET / PATCH / DELETE | `/api/users/me` | профіль: ім'я, email, телефон, валюта |
| PATCH | `/api/users/me/password` | зміна пароля, повертає новий токен |
| GET / PATCH | `/api/users/me/settings` | тема, push-сповіщення, Face ID |

### Рахунки, категорії, транзакції
| Метод | Шлях | Опис |
|---|---|---|
| GET / POST | `/api/accounts` | рахунки |
| GET / PATCH / DELETE | `/api/accounts/:id` | рахунок |
| GET / POST | `/api/categories` | системні і власні категорії (`type`, `search`) |
| GET / PATCH / DELETE | `/api/categories/:id` | категорія (системні тільки для читання) |
| GET / POST | `/api/transactions` | транзакції з фільтрами `type`, `category_id`, `account_id`, `from`, `to`, `search`, `page`, `limit` |
| GET / PATCH / DELETE | `/api/transactions/:id` | транзакція; баланс рахунку оновлюється автоматично |

### Головний екран, бюджети, цілі
| Метод | Шлях | Опис |
|---|---|---|
| GET | `/api/dashboard` | баланс, дохід і витрати за місяць, рахунки, останні транзакції |
| GET / POST | `/api/budgets` | бюджети з прогресом |
| GET | `/api/budgets/current` | бюджет на поточний період |
| GET / PATCH / DELETE | `/api/budgets/:id` | бюджет |
| GET / POST | `/api/goals` | фінансові цілі з прогресом |
| GET / PATCH / DELETE | `/api/goals/:id` | ціль |
| GET / POST | `/api/goals/:id/contributions` | історія і додавання накопичень |

### Аналітика і сповіщення
| Метод | Шлях | Опис |
|---|---|---|
| GET | `/api/analytics` | статистика за `period` (week, month, year), `date`, `type` |
| GET | `/api/analytics/trend` | доходи і витрати по місяцях (`months`) |
| GET | `/api/analytics/forecast` | прогноз витрат на наступний місяць і незвично великі покупки (ML) |
| GET | `/api/notifications` | сповіщення (`group`: budget, goal, transaction) |
| GET | `/api/notifications/unread-count` | кількість непрочитаних |
| PATCH | `/api/notifications/:id/read`, `/api/notifications/read-all` | позначити прочитаними |
| DELETE | `/api/notifications/:id` | видалити сповіщення |

### Чеки і FinAI-помічник (ML-сервіс)
| Метод | Шлях | Опис |
|---|---|---|
| POST | `/api/receipts/scan` | фото чека (`multipart/form-data`, поле `file`) → магазин, позиції, сума, категорія |
| POST | `/api/receipts` | зберегти чек як витрату з позиціями |
| GET | `/api/receipts`, `/api/receipts/:id` | збережені чеки |
| GET | `/api/categories/suggest` | підказка категорії за назвою покупки (`title`) |
| POST | `/api/assistant/chat` | запитання помічнику, відповідь і запропонована дія |
| GET / DELETE | `/api/assistant/messages` | історія чату |
| POST | `/api/assistant/messages/:id/apply` | застосувати дію помічника (розподілити бюджет, списати з категорії, додати витрату) |

Детальні схеми запитів і відповідей — у Swagger.

## Формат помилок

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": ["amount must be a positive number"],
  "path": "/api/transactions",
  "timestamp": "2026-11-30T17:25:34.616Z"
}
```

`message` може бути рядком або масивом (помилки валідації).

## Скрипти

| Команда | Опис |
|---|---|
| `npm run start:dev` | запуск з автоперезавантаженням |
| `npm run build` | збірка в `dist/` |
| `npm run start:prod` | запуск зібраної версії |
| `npm test` | юніт-тести |
| `npm run test:e2e` | e2e-тести (потрібна база) |
| `npm run lint` | перевірка коду |

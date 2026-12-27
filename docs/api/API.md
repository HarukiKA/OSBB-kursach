# API-контракт Backend «Автоматизована система ОСББ»

Документація REST API для інтеграції клієнтської частини (Frontend) із сервером ОСББ.

---

## 1. Загальні правила взаємодії

- **Базовий URL:** `http://localhost:3000/api`
- **Формат обміну даними:** JSON (`Content-Type: application/json; charset=utf-8`)
- **Авторизація:** JWT Bearer-токен у заголовку:
  ```http
  Authorization: Bearer <token>
  ```
- **Грошові суми та площі (`Decimal`):** завжди повертаються у вигляді рядка з фіксованими двома знаками після крапки (наприклад, `"520.60"`, `"54.80"`), щоб уникнути похибок `IEEE 754 float` у JavaScript. При відправці на сервер (`POST` / `PUT`) допускається рядок (`"520.60"`) або число (`520.6`).
- **Дати:** ISO 8601 (`"2026-12-15T12:00:00.000Z"`). Період нарахувань (`period`): рядок формату `"YYYY-MM"` (наприклад, `"2026-12"`).
- **Єдиний формат помилок (`4xx` / `5xx`):**
  ```json
  {
    "status": "error",
    "message": "Опис помилки українською мовою"
  }
  ```

### Перелік Enum-значень
- `Role`: `"ADMIN"` | `"RESIDENT"`
- `PaymentStatus`: `"PENDING"` | `"PAID"` | `"OVERDUE"` | `"CANCELLED"`
- `RequestStatus`: `"NEW"` | `"IN_PROGRESS"` | `"RESOLVED"` | `"REJECTED"`
- `RequestPriority`: `"LOW"` | `"MEDIUM"` | `"HIGH"` | `"URGENT"`

### Тестові облікові записи (після `npm run seed`)

| Роль | Email | Пароль | Квартира |
| :--- | :--- | :--- | :--- |
| `ADMIN` | `b.savchuk@osbb-zatyshok.ua` | `Savchuk#Admin2026` | — |
| `RESIDENT` | `o.kovalchuk@ukr.net` | `Kovalchuk!12osbb` | Кв. `12` (`id: 1`) |
| `RESIDENT` | `t.melnyk@gmail.com` | `Melnyk!18osbb` | Кв. `18` (`id: 2`) |
| `RESIDENT` | `i.lysenko@ukr.net` | `Lysenko!24osbb` | Кв. `24` (`id: 3`, має прострочені рахунки) |
| `RESIDENT` | `d.bondarenko@gmail.com` | `Bondarenko!35osbb` | Кв. `35` (`id: 4`) |
| `RESIDENT` | `n.shevchenko@ukr.net` | `Shevchenko!47osbb` | Кв. `47` (`id: 5`) |

---

## 2. Health-check

### `GET /api/health`
- **Доступ:** Публічний
- **Відповідь `200 OK`:**
  ```json
  {
    "status": "ok",
    "database": "connected",
    "timestamp": "2026-12-15T12:00:00.000Z",
    "uptime": 42.15
  }
  ```

---

## 3. Модуль 1: Авторизація (`/api/auth`)

### `POST /api/auth/login`
- **Доступ:** Публічний
- **Тіло запиту:**
  ```json
  {
    "email": "o.kovalchuk@ukr.net",
    "password": "Kovalchuk!12osbb"
  }
  ```
- **Відповідь `200 OK`:**
  ```json
  {
    "token": "<jwt_token>",
    "user": {
      "id": 2,
      "email": "o.kovalchuk@ukr.net",
      "name": "Ковальчук Оксана Петрівна",
      "phone": "+380504128834",
      "role": "RESIDENT",
      "active": true,
      "apartmentId": 1,
      "apartment": {
        "id": 1,
        "number": "12",
        "entrance": 1,
        "floor": 3,
        "area": "54.80",
        "roomsCount": 2
      },
      "createdAt": "2026-12-15T12:00:00.000Z"
    }
  }
  ```

### `POST /api/auth/register`
Реєстрація нового мешканця (завжди створює користувача з роллю `"RESIDENT"`).
- **Доступ:** Публічний
- **Тіло запиту:**
  ```json
  {
    "email": "new.resident@ukr.net",
    "password": "Password123!",
    "name": "Ткаченко Максим Олегович",
    "phone": "+380671234567",
    "apartmentId": 6
  }
  ```
  *(Поля `phone` та `apartmentId` є необов’язковими).*
- **Відповідь `201 Created`:** `{ "token": "...", "user": { ... } }`
- **Помилки:** `400` (невалідні дані, пароль < 8 символів), `404` (квартиру не знайдено), `409` (email зайнятий).

### `GET /api/auth/me`
- **Доступ:** `ADMIN`, `RESIDENT` (потрібен `Bearer` токен)
- **Відповідь `200 OK`:** `{ "user": { ... } }`

### `POST /api/auth/logout`
- **Доступ:** Публічний / Авторизований (клієнт видаляє збережений JWT)
- **Відповідь `200 OK`:** `{ "message": "Вихід виконано успішно" }`

---

## 4. Модуль 2: Користувачі (`/api/users`)

> Поле `passwordHash` ніколи не повертається у жодному ендпоінті.

### `GET /api/users`
- **Доступ:** Тільки `ADMIN`
- **Query-параметри (необов’язкові):**
  - `role`: `"ADMIN"` | `"RESIDENT"`
  - `active`: `"true"` | `"false"`
  - `apartmentId`: число або `"unassigned"` / `"null"` (мешканці без прив’язаної квартири)
  - `search`: пошук за ПІБ, email або телефоном
- **Відповідь `200 OK`:** `{ "users": [ /* масив PublicUser */ ] }`

### `GET /api/users/:id`
- **Доступ:** `ADMIN` (будь-який користувач) або `RESIDENT` (**лише власний `:id`**, інакше `403 Forbidden`).
- **Відповідь `200 OK`:** `{ "user": { ... } }`

### `POST /api/users`
- **Доступ:** Тільки `ADMIN`
- **Тіло запиту:**
  ```json
  {
    "email": "resident52@ukr.net",
    "password": "Resident52#Pass",
    "name": "Гриценко Андрій Вікторович",
    "phone": "+380671112233",
    "role": "RESIDENT",
    "active": true,
    "apartmentId": 6
  }
  ```
- **Відповідь `201 Created`:** `{ "user": { ... } }`

### `PUT /api/users/:id`
- **Доступ:**
  - `ADMIN`: може оновлювати будь-які поля, включно з прив’язкою/відв’язкою до квартири (`"apartmentId": 6` або `"apartmentId": null`), роллю та статусом `active` (із захистом від самоблокування).
  - `RESIDENT`: може редагувати **лише власний** профіль і **лише** поля `name`, `phone`, `email`, `password` (спроба передати `role`, `active` чи `apartmentId` поверне `403`).
- **Відповідь `200 OK`:** `{ "user": { ... } }`

### `DELETE /api/users/:id`
- **Доступ:** Тільки `ADMIN` (видалити власний обліковий запис неможливо — `400`).
- **Відповідь `200 OK`:** `{ "message": "Користувача успішно видалено" }`

---

## 5. Модуль 3: Квартири (`/api/apartments`)

### `GET /api/apartments`
- **Доступ:**
  - `ADMIN`: повертає всі квартири будинку. Підтримує query-фільтри `entrance` (число), `vacant` (`"true"` | `"false"`), `search` (за номером квартири).
  - `RESIDENT`: повертає масив **лише з власною квартирою** (або `[]`, якщо мешканець ще не прив’язаний).
- **Відповідь `200 OK`:**
  ```json
  {
    "apartments": [
      {
        "id": 1,
        "number": "12",
        "entrance": 1,
        "floor": 3,
        "area": "54.80",
        "roomsCount": 2,
        "residents": [
          {
            "id": 2,
            "email": "o.kovalchuk@ukr.net",
            "name": "Ковальчук Оксана Петрівна",
            "phone": "+380504128834",
            "role": "RESIDENT",
            "active": true
          }
        ],
        "counts": {
          "residents": 1,
          "payments": 3,
          "requests": 1
        },
        "createdAt": "2026-12-15T12:00:00.000Z",
        "updatedAt": "2026-12-15T12:00:00.000Z"
      }
    ]
  }
  ```

### `GET /api/apartments/:id`
- **Доступ:** `ADMIN` (будь-яка квартира) або `RESIDENT` (**лише власна квартира**, інакше `403`).
- **Відповідь `200 OK`:** `{ "apartment": { ... } }`

### `POST /api/apartments`
- **Доступ:** Тільки `ADMIN`
- **Тіло запиту:**
  ```json
  {
    "number": "53",
    "entrance": 2,
    "floor": 8,
    "area": "48.75",
    "roomsCount": 2,
    "residentIds": [7]
  }
  ```
  *(`residentIds` необов’язкове).*
- **Відповідь `201 Created`:** `{ "apartment": { ... } }`

### `PUT /api/apartments/:id` та `PUT /api/apartments/:id/residents`
- **Доступ:** Тільки `ADMIN`
- **Опис:** `PUT /api/apartments/:id` дозволяє оновити характеристики квартири (`number`, `entrance`, `floor`, `area`, `roomsCount`) та/або синхронізувати список прив’язаних мешканців через масив `residentIds` (передача `"residentIds": []` відв’язує всіх мешканців від квартири). `PUT /api/apartments/:id/residents` приймає `{ "residentIds": [2, 8] }`.
- **Відповідь `200 OK`:** `{ "apartment": { ... } }`

---

## 6. Модуль 4: Платежі та Тарифи (`/api/payments`, `/api/tariffs`)

### `GET /api/tariffs`
- **Доступ:** `ADMIN` (всі тарифи, або `?active=true`), `RESIDENT` (автоматично лише активні тарифи).
- **Відповідь `200 OK`:**
  ```json
  {
    "tariffs": [
      {
        "id": 1,
        "name": "Утримання будинку та прибудинкової території",
        "description": "...",
        "unit": "м²",
        "rate": "9.50",
        "active": true,
        "effectiveFrom": "2026-01-01T00:00:00.000Z",
        "createdAt": "2026-12-15T12:00:00.000Z",
        "updatedAt": "2026-12-15T12:00:00.000Z"
      }
    ]
  }
  ```

### `POST /api/tariffs` та `PUT /api/tariffs/:id`
- **Доступ:** Тільки `ADMIN`
- **Тіло запиту:** `{ "name": "...", "unit": "м²", "rate": "10.25", "description": "...", "active": true }`

---

### `GET /api/payments`
- **Доступ:**
  - `ADMIN`: бачить усі платежі ОСББ. Може фільтрувати за `apartmentId`, `userId`, `tariffId`, `status`, `period` (`YYYY-MM`), `fromPeriod`, `toPeriod`.
  - `RESIDENT`: бачить **виключно платежі своєї квартири** (спроба передати чужий `apartmentId` або `userId` повертає `403`). Може фільтрувати власну історію за `status`, `period`, `fromPeriod`, `toPeriod`, `tariffId`.
- **Відповідь `200 OK`:**
  ```json
  {
    "payments": [
      {
        "id": 3,
        "apartmentId": 1,
        "userId": 2,
        "tariffId": 1,
        "amount": "520.60",
        "period": "2026-12",
        "status": "PENDING",
        "description": "Утримання будинку за грудень 2026 (54.80 м² × 9.50 грн)",
        "dueDate": "2026-12-20T23:59:59.000Z",
        "paidAt": null,
        "createdAt": "2026-12-15T12:00:00.000Z",
        "updatedAt": "2026-12-15T12:00:00.000Z",
        "apartment": { "id": 1, "number": "12", "entrance": 1, "floor": 3, "area": "54.80" },
        "user": { "id": 2, "name": "Ковальчук Оксана Петрівна", "email": "o.kovalchuk@ukr.net" },
        "tariff": { "id": 1, "name": "Утримання будинку та прибудинкової території", "unit": "м²", "rate": "9.50" }
      }
    ],
    "summary": {
      "count": 3,
      "totalAmount": "1106.20",
      "paidAmount": "585.60",
      "pendingAmount": "520.60",
      "overdueAmount": "0.00"
    }
  }
  ```

### `GET /api/payments/:id`
- **Доступ:** `ADMIN` або `RESIDENT` (лише платіж своєї квартири, інакше `403`).
- **Відповідь `200 OK`:** `{ "payment": { ... } }`

### `POST /api/payments`
- **Доступ:**
  - `ADMIN`: створює нарахування/платіж для будь-якої квартири. Якщо `amount` **не вказано**, але передано `tariffId`, сервер автоматично обчислює точну суму через `Prisma.Decimal` (`area × rate` для тарифів за `"м²"`, або фіксований `rate`).
  - `RESIDENT`: може створити добровільний платіж лише для власної квартири (автоматично `status: "PAID"`, `paidAt: now`, `userId: currentUser.id`).
- **Приклад запиту (`ADMIN`):**
  ```json
  {
    "apartmentId": 1,
    "tariffId": 3,
    "period": "2026-12",
    "status": "PENDING",
    "dueDate": "2026-12-20T23:59:59.000Z"
  }
  ```
- **Відповідь `201 Created`:** `{ "payment": { ... } }`

### `PUT /api/payments/:id`
- **Доступ:**
  - `ADMIN`: повне редагування суми, статусу, періоду, опису, тарифу.
  - `RESIDENT`: може **лише оплатити власний рахунок** зі статусом `PENDING` або `OVERDUE`, відправивши:
    ```json
    { "status": "PAID" }
    ```
    Спроба мешканця змінити `amount`, `period` або чужий рахунок поверне `403 Forbidden`.
- **Відповідь `200 OK`:** `{ "payment": { ... } }`

---

## 7. Модуль 5: Заявки (`/api/requests`)

### `GET /api/requests`
- **Доступ:**
  - `ADMIN`: усі заявки ОСББ. Фільтри: `status`, `priority`, `category`, `apartmentId`, `authorId`, `search`.
  - `RESIDENT`: **лише власні заявки** (`authorId = currentUser.id`). Фільтри: `status`, `priority`, `category`, `search`.
- **Відповідь `200 OK`:**
  ```json
  {
    "requests": [
      {
        "id": 1,
        "title": "Підтікає стояк холодної води у ванній кімнаті",
        "description": "На стику труби стояка холодної води з’явилася волога та краплі...",
        "category": "Сантехніка",
        "status": "IN_PROGRESS",
        "priority": "HIGH",
        "adminComment": "Майстра-сантехніка призначено на 16.12 о 11:00...",
        "authorId": 2,
        "apartmentId": 1,
        "resolvedAt": null,
        "createdAt": "2026-12-15T12:00:00.000Z",
        "updatedAt": "2026-12-15T12:00:00.000Z",
        "author": {
          "id": 2,
          "name": "Ковальчук Оксана Петрівна",
          "email": "o.kovalchuk@ukr.net",
          "phone": "+380504128834"
        },
        "apartment": { "id": 1, "number": "12", "entrance": 1, "floor": 3 }
      }
    ]
  }
  ```

### `GET /api/requests/:id`
- **Доступ:** `ADMIN` або `RESIDENT` (лише власна заявка, інакше `403`).
- **Відповідь `200 OK`:** `{ "request": { ... } }`

### `POST /api/requests`
- **Доступ:** `RESIDENT`, `ADMIN` (нова заявка завжди отримує `status: "NEW"`).
- **Тіло запиту:**
  ```json
  {
    "title": "Не працює домофон у 1-му під’їзді",
    "description": "Виклична панель не реагує на натискання кнопок квартир.",
    "category": "Домофон",
    "priority": "HIGH"
  }
  ```
- **Відповідь `201 Created`:** `{ "request": { ... } }`

### `PUT /api/requests/:id` та `PUT|PATCH /api/requests/:id/status`
- **Доступ:**
  - `ADMIN`: може змінювати `status` (`NEW`, `IN_PROGRESS`, `RESOLVED`, `REJECTED`), додавати `adminComment` (при переході у `RESOLVED` / `REJECTED` сервер автоматично фіксує `resolvedAt`), а також оновлювати інші поля заявки.
  - `RESIDENT`: може редагувати `title`, `description`, `category`, `priority` **лише власної заявки** і **лише поки вона має статус `"NEW"`** (інакше `400`). Спроба змінити `status` або `adminComment` поверне `403`.
- **Приклад зміни статусу адміном (`PATCH /api/requests/1/status`):**
  ```json
  {
    "status": "RESOLVED",
    "adminComment": "Стояк відремонтовано, протікання усунено."
  }
  ```
- **Відповідь `200 OK`:** `{ "request": { ... } }`

---

## 8. Модуль 6: Dashboard (`GET /api/dashboard`)

Повертає різну структуру даних залежно від ролі поточного користувача (`role: "ADMIN"` або `role: "RESIDENT"`).

### Відповідь для `ADMIN` (`200 OK`)
```json
{
  "role": "ADMIN",
  "dashboard": {
    "overview": {
      "totalUsers": 6,
      "activeResidents": 5,
      "totalApartments": 6,
      "occupiedApartments": 5,
      "vacantApartments": 1,
      "totalArea": "340.00",
      "activeTariffs": 3
    },
    "finances": {
      "totalBilled": "4957.41",
      "totalPaid": "2038.98",
      "totalPending": "1938.95",
      "totalOverdue": "979.48",
      "totalUnpaidDebt": "2918.43",
      "collectionRatePercent": 41.13,
      "paymentsCount": {
        "total": 11,
        "paid": 5,
        "pending": 3,
        "overdue": 3,
        "cancelled": 0
      },
      "debtors": [
        {
          "apartmentId": 3,
          "apartmentNumber": "24",
          "entrance": 1,
          "floor": 7,
          "overdueAmount": "733.40",
          "pendingAmount": "0.00",
          "residents": [
            {
              "id": 4,
              "name": "Лисенко Ірина Миколаївна",
              "email": "i.lysenko@ukr.net",
              "phone": "+380972349076"
            }
          ]
        }
      ]
    },
    "requests": {
      "counts": {
        "total": 5,
        "new": 1,
        "inProgress": 2,
        "resolved": 1,
        "rejected": 1,
        "urgentOpen": 1
      },
      "recentRequests": [ /* останні 5 заявок */ ]
    },
    "recentPayments": [ /* останні 5 платежів */ ]
  }
}
```

### Відповідь для `RESIDENT` (`200 OK`)
```json
{
  "role": "RESIDENT",
  "dashboard": {
    "profile": {
      "id": 2,
      "name": "Ковальчук Оксана Петрівна",
      "email": "o.kovalchuk@ukr.net",
      "phone": "+380504128834",
      "apartment": {
        "id": 1,
        "number": "12",
        "entrance": 1,
        "floor": 3,
        "area": "54.80",
        "roomsCount": 2
      }
    },
    "finances": {
      "totalPaid": "585.60",
      "pendingToPay": "520.60",
      "overdueDebt": "0.00",
      "totalDueNow": "520.60",
      "unpaidBills": [
        {
          "id": 3,
          "amount": "520.60",
          "period": "2026-12",
          "status": "PENDING",
          "description": "Утримання будинку за грудень 2026 (54.80 м² × 9.50 грн)",
          "dueDate": "2026-12-20T23:59:59.000Z",
          "tariffName": "Утримання будинку та прибудинкової території"
        }
      ],
      "recentPayments": [ /* останні 5 платежів власної квартири */ ]
    },
    "requests": {
      "counts": {
        "total": 1,
        "new": 0,
        "inProgress": 1,
        "resolved": 0,
        "rejected": 0
      },
      "recentRequests": [ /* останні 5 власних заявок */ ]
    },
    "activeTariffs": [
      { "id": 1, "name": "Утримання будинку та прибудинкової території", "unit": "м²", "rate": "9.50" },
      { "id": 2, "name": "Вивіз побутових відходів", "unit": "квартира", "rate": "65.00" },
      { "id": 3, "name": "Внесок до резервного ремонтного фонду", "unit": "м²", "rate": "3.20" }
    ]
  }
}
```

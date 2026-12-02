# WT-10. REST API на Express и PostgreSQL

Лабораторная работа № 10 по дисциплине «Web-технологии».

**Автор:** Акушевич Андрей Сергеевич, группа УИР-1

## Описание

REST API для учёта банковских счетов на Node.js и Express.
Данные хранятся в PostgreSQL, доступ к базе выполняется через
пакет `pg` и пул соединений. Все SQL-запросы параметризованные.

Версии при разработке: Node.js v26.13.1, npm 11.20.0.

## Структура проекта

```
wt-lab10-10express-akushevich/
├── db/
│   ├── index.js
│   └── init.js
├── app.js
├── package.json
├── package-lock.json
├── Dockerfile
└── README.md
```

## Маршруты

| Метод | URL | Назначение | Статус |
|---|---|---|---|
| GET | `/` | проверка сервера | 200 |
| GET | `/api/info` | информация о приложении | 200 |
| POST | `/api/test` | возвращает полученное тело запроса | 200 |
| GET | `/api/db-test` | проверка подключения к БД | 200 / 500 |
| GET | `/api/accounts` | список счетов | 200 |
| GET | `/api/accounts/search?name=...` | поиск по владельцу или номеру | 200 |
| GET | `/api/accounts/:id` | один счёт | 200 / 400 / 404 |
| POST | `/api/accounts` | создать счёт | 201 / 400 |
| PUT | `/api/accounts/:id` | изменить счёт | 200 / 400 / 404 |
| DELETE | `/api/accounts/:id` | удалить счёт | 200 / 400 / 404 |
| любой | неизвестный адрес | `{"error":"Маршрут не найден"}` | 404 |

## Пример

Запрос `POST /api/accounts`:

```json
{
  "ownerName": "Новиков Сергей Олегович",
  "accountNumber": "BY06SAV0006",
  "balance": 1500.50,
  "isActive": true,
  "description": "Зарплатный счёт"
}
```

## Запуск

1. Установить Node.js 20 или новее и PostgreSQL, создать базу `wt_lab10`.
2. Скопировать `.env.example` в `.env` и указать свой пароль.
3. Установить зависимости и запустить:

```bash
npm install
npm start
```

При запуске приложение создаёт таблицу `BankAccounts` (если её нет)
и добавляет тестовые счета в пустую таблицу.

## Переменные окружения

| Переменная | Назначение |
|---|---|
| `DATABASE_URL` | адрес PostgreSQL вида `postgresql://user:password@host:5432/database` |
| `DB_SCHEMA` | необязательно: отдельная схема в общей базе (например, `lab10`) |
| `DATABASE_SSL` | необязательно: `true` для внешних баз с обязательным SSL |
| `PORT` | порт HTTP-сервера, задаётся платформой |

Пароли и строки подключения в репозитории не хранятся.

## Запуск в Docker

```bash
docker build -t wt-lab10-10express-akushevich .
docker run --rm -p 10000:10000 -e DATABASE_URL="postgresql://user:password@host:5432/database" wt-lab10-10express-akushevich
```

Вместо `host`, `user` и `password` подставьте параметры своей базы.

## Публикация на Render

Приложение публикуется как Web Service. Вариант Node: команда сборки
`npm install`, команда запуска `npm start`. Вариант Docker: сборка по
`Dockerfile`. База PostgreSQL подключается переменной `DATABASE_URL`
(Internal Database URL базы Render).

## Ссылки

GitHub:
https://github.com/AndreyUIR/wt-lab10-10express-akushevich

Render:
https://wt-lab10-10express-akushevich.onrender.com
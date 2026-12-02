// Локально переменные читаются из файла .env.
// На Render файла нет, там используются переменные окружения.
if (typeof process.loadEnvFile === "function") {
  try {
    process.loadEnvFile();
  } catch {
    // файла .env нет: используем переменные окружения системы
  }
}

const express = require("express");
const pool = require("./db");
const { initDatabase } = require("./db/init");

const app = express();
const port = process.env.PORT || 3000;

// Столбцы таблицы с именами в camelCase для JSON-ответов
const ACCOUNT_COLUMNS = `
  "Id" AS "id",
  "OwnerName" AS "ownerName",
  "AccountNumber" AS "accountNumber",
  "Balance" AS "balance",
  "IsActive" AS "isActive",
  "CreatedAt" AS "createdAt",
  "Description" AS "description"
`;

// Идентификатор из адреса: целое положительное число или null
function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
}

// Проверка входных данных счёта
function validateAccount(input) {
  const errors = [];

  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    return {
      errors: ["Тело запроса должно быть JSON-объектом"],
      data: null
    };
  }

  const ownerName =
    typeof input.ownerName === "string" ? input.ownerName.trim() : "";

  if (!ownerName) {
    errors.push("Укажите владельца счёта (ownerName)");
  } else if (ownerName.length > 100) {
    errors.push("ownerName: не более 100 символов");
  }

  const accountNumber =
    typeof input.accountNumber === "string" ? input.accountNumber.trim() : "";

  if (!accountNumber) {
    errors.push("Укажите номер счёта (accountNumber)");
  } else if (accountNumber.length < 6 || accountNumber.length > 34) {
    errors.push("accountNumber: от 6 до 34 символов");
  }

  let balance = input.balance;

  if (typeof balance === "string" && balance.trim() !== "") {
    balance = Number(balance);
  }

  if (typeof balance !== "number" || !Number.isFinite(balance)) {
    errors.push("balance должен быть числом");
  } else if (balance < 0 || balance > 1000000000) {
    errors.push("balance: от 0 до 1 000 000 000");
  }

  let isActive = input.isActive;

  if (isActive === undefined) {
    isActive = true;
  } else if (typeof isActive !== "boolean") {
    errors.push("isActive должен быть true или false");
  }

  let description = input.description;

  if (description === undefined || description === null) {
    description = "";
  } else if (typeof description !== "string") {
    errors.push("description должен быть строкой");
  } else if (description.length > 500) {
    errors.push("description: не более 500 символов");
  }

  return {
    errors,
    data: { ownerName, accountNumber, balance, isActive, description }
  };
}

// Middleware: разбор JSON в теле запроса (до маршрутов)
app.use(express.json());

app.get("/", (req, res) => {
  res.send("Express работает!");
});

app.get("/api/info", (req, res) => {
  res.json({
    application: "Web Technologies",
    technology: "Node.js + Express",
    database: "PostgreSQL"
  });
});

app.post("/api/test", (req, res) => {
  res.json({
    message: "Данные получены",
    data: req.body ?? null
  });
});

app.get("/api/db-test", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT NOW() AS current_time,
              current_database() AS database,
              current_schema() AS schema`
    );
    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Ошибка подключения к базе данных"
    });
  }
});

// ----- Задание 10: список счетов -----
app.get("/api/accounts", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT ${ACCOUNT_COLUMNS}
       FROM "BankAccounts"
       ORDER BY "Id"`
    );

    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Ошибка получения счетов"
    });
  }
});

// ----- Задание 15: поиск по владельцу или номеру счёта -----
app.get("/api/accounts/search", async (req, res) => {
  try {
    const name = String(req.query.name ?? "").trim();

    // Спецсимволы LIKE (%, _, \) из запроса пользователя экранируем
    const pattern = `%${name.replace(/[\\%_]/g, "\\$&")}%`;

    const result = await pool.query(
      `SELECT ${ACCOUNT_COLUMNS}
       FROM "BankAccounts"
       WHERE "OwnerName" ILIKE $1
          OR "AccountNumber" ILIKE $1
       ORDER BY "Id"`,
      [pattern]
    );

    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Ошибка поиска"
    });
  }
});

// ----- Задание 11: счёт по идентификатору -----
app.get("/api/accounts/:id", async (req, res) => {
  const id = parseId(req.params.id);

  if (id === null) {
    return res.status(400).json({
      error: "Некорректный идентификатор"
    });
  }

  try {
    const result = await pool.query(
      `SELECT ${ACCOUNT_COLUMNS}
       FROM "BankAccounts"
       WHERE "Id" = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: "Счёт не найден"
      });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Ошибка получения счёта"
    });
  }
});

// ----- Задание 12: создание счёта -----
app.post("/api/accounts", async (req, res) => {
  const { errors, data } = validateAccount(req.body);

  if (errors.length > 0) {
    return res.status(400).json({
      error: "Некорректные данные счёта",
      details: errors
    });
  }

  try {
    const result = await pool.query(
      `INSERT INTO "BankAccounts"
         ("OwnerName", "AccountNumber", "Balance", "IsActive", "Description")
       VALUES ($1, $2, $3, $4, $5)
       RETURNING ${ACCOUNT_COLUMNS}`,
      [
        data.ownerName,
        data.accountNumber,
        data.balance,
        data.isActive,
        data.description
      ]
    );

    const account = result.rows[0];

    res
      .status(201)
      .location(`/api/accounts/${account.id}`)
      .json(account);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Ошибка создания счёта"
    });
  }
});

// ----- Задание 13: изменение счёта -----
app.put("/api/accounts/:id", async (req, res) => {
  const id = parseId(req.params.id);

  if (id === null) {
    return res.status(400).json({
      error: "Некорректный идентификатор"
    });
  }

  const { errors, data } = validateAccount(req.body);

  if (errors.length > 0) {
    return res.status(400).json({
      error: "Некорректные данные счёта",
      details: errors
    });
  }

  try {
    const result = await pool.query(
      `UPDATE "BankAccounts"
       SET "OwnerName" = $1,
           "AccountNumber" = $2,
           "Balance" = $3,
           "IsActive" = $4,
           "Description" = $5
       WHERE "Id" = $6
       RETURNING ${ACCOUNT_COLUMNS}`,
      [
        data.ownerName,
        data.accountNumber,
        data.balance,
        data.isActive,
        data.description,
        id
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: "Счёт не найден"
      });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Ошибка изменения счёта"
    });
  }
});

// ----- Задание 14: удаление счёта -----
app.delete("/api/accounts/:id", async (req, res) => {
  const id = parseId(req.params.id);

  if (id === null) {
    return res.status(400).json({
      error: "Некорректный идентификатор"
    });
  }

  try {
    const result = await pool.query(
      `DELETE FROM "BankAccounts"
       WHERE "Id" = $1
       RETURNING ${ACCOUNT_COLUMNS}`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: "Счёт не найден"
      });
    }

    res.json({
      message: "Счёт удалён",
      account: result.rows[0]
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Ошибка удаления счёта"
    });
  }
});
// Неизвестный маршрут
app.use((req, res) => {
  res.status(404).json({
    error: "Маршрут не найден"
  });
});

// Обработчик ошибок (в том числе неверный JSON в теле запроса)
app.use((error, req, res, next) => {
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      error: "Некорректный JSON в теле запроса"
    });
  }

  console.error(error);
  res.status(500).json({
    error: "Внутренняя ошибка сервера"
  });
});

const server = app.listen(port, "0.0.0.0", (error) => {
  if (error) {
    console.error("Не удалось запустить сервер:", error.message);
    process.exit(1);
  }

  console.log(`Версия Node.js: ${process.version}`);
  console.log(`Server started on port ${port}`);
});

// Подготовка таблицы. Если база недоступна, сервер продолжает работать,
// а API отвечает ошибкой 500 (проверяется маршрутом /api/db-test).
initDatabase()
  .then(() => console.log("База данных готова"))
  .catch((error) =>
    console.error("Не удалось подготовить базу данных:", error.message)
  );

// Корректная остановка (Docker и Render посылают SIGTERM)
process.on("SIGTERM", () => {
  console.log("Получен SIGTERM, останавливаем сервер");
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
});
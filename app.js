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

// ===== МАРШРУТЫ СЧЕТОВ (добавляются в Блоках 4 и 5) =====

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
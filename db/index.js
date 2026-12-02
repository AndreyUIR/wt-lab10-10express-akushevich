const { Pool, types } = require("pg");

// Тип numeric (OID 1700) возвращаем числом, а не строкой
types.setTypeParser(1700, (value) => parseFloat(value));

const rawUrl = process.env.DATABASE_URL;

if (!rawUrl) {
  throw new Error(
    "Не задана переменная окружения DATABASE_URL (см. файл .env.example)"
  );
}

// SSL включается переменной DATABASE_SSL=true или параметром sslmode в адресе.
const url = new URL(rawUrl);
const sslMode = url.searchParams.get("sslmode");
url.searchParams.delete("sslmode");
url.searchParams.delete("channel_binding");

const useSsl =
  process.env.DATABASE_SSL === "true" ||
  (sslMode !== null && sslMode !== "disable");

const pool = new Pool({
  connectionString: url.toString(),
  ssl: useSsl ? { rejectUnauthorized: false } : false,
  max: 5,
  connectionTimeoutMillis: 5000
});

// Необязательно: отдельная схема в общей базе (см. раздел о единственной бесплатной базе Render)
const schema = (process.env.DB_SCHEMA || "").trim();

if (schema && !/^[A-Za-z_][A-Za-z0-9_]{0,62}$/.test(schema)) {
  throw new Error("DB_SCHEMA содержит недопустимое имя схемы");
}

if (schema) {
  pool.on("connect", (client) => {
    client
      .query(`SET search_path TO "${schema}"`)
      .catch((error) => console.error("Не удалось выбрать схему:", error.message));
  });
}

// Ошибка простаивающего соединения не должна завершать приложение
pool.on("error", (error) => {
  console.error("Ошибка соединения с базой данных:", error.message);
});

pool.schema = schema;

module.exports = pool;
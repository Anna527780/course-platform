require("dotenv").config();

const config = {
  username: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD || "postgres",
  database: process.env.DB_NAME || "course_platform",
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 5433),
  dialect: "postgres",
};

module.exports = {
  development: { ...config },
  test: {
    ...config,
    database: "course_platform_test",
  },
  production: {
    ...config,
    dialectOptions: {
      ssl: {
        require: true,
        rejectUnauthorized: false,
      },
    },
  },
};

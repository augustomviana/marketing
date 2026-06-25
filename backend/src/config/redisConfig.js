// backend/src/config/redisConfig.js

export const redisConfig = {
  host: process.env.REDIS_HOST || '127.0.0.1',
  port: process.env.REDIS_PORT ? Number(process.env.REDIS_PORT) : 6379,
  // username: process.env.REDIS_USER, // se precisar
  // password: process.env.REDIS_PASS, // se precisar
};
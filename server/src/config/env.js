require('dotenv').config({ quiet: true });

const { z } = require('zod');

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters').optional(),
  JWT_EXPIRES_IN: z.string().default('1d'),
  ADMIN_NAME: z.string().optional(),
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(8).optional(),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const details = parsedEnv.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration: ${details}`);
}

const env = parsedEnv.data;
const config = {
  port: env.PORT,
  mongoUri: env.MONGODB_URI,
  corsOrigins: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean),
  nodeEnv: env.NODE_ENV,
  jwtSecret: env.JWT_SECRET,
  jwtExpiresIn: env.JWT_EXPIRES_IN,
  adminName: env.ADMIN_NAME,
  adminEmail: env.ADMIN_EMAIL?.trim().toLowerCase(),
  adminPassword: env.ADMIN_PASSWORD,
  isProduction: env.NODE_ENV === 'production',
};

function validateRuntimeConfig() {
  if (!config.jwtSecret) {
    throw new Error('JWT_SECRET is required');
  }
}

module.exports = { ...config, validateRuntimeConfig };

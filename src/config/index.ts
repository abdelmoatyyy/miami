import dotenv from "dotenv";
import { z } from "zod";

// Load environment variables
dotenv.config();

// Comprehensive environment validation schema
const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: z
    .string()
    .transform(Number)
    .pipe(z.number().min(1).max(65535))
    .default("3000"),

  // Database
  MONGODB_URI: z.string().min(1, "MongoDB URI is required"),

  // JWT Configuration
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, "JWT Access Secret must be at least 32 characters"),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32, "JWT Refresh Secret must be at least 32 characters"),
  JWT_ACCESS_TTL: z
    .string()
    .regex(/^\d+[smhd]$/, "Invalid JWT Access TTL format (e.g., 15m, 1h)")
    .default("15m"),
  JWT_REFRESH_TTL: z
    .string()
    .regex(/^\d+[smhd]$/, "Invalid JWT Refresh TTL format (e.g., 7d, 30d)")
    .default("7d"),

  // Security
  QR_SIGN_SECRET: z
    .string()
    .min(32, "QR Sign Secret must be at least 32 characters"),
  BCRYPT_ROUNDS: z
    .string()
    .transform(Number)
    .pipe(z.number().min(10).max(15))
    .default("12"),

  // CORS
  CORS_ORIGIN: z
    .string()
    .url("Invalid CORS origin URL")
    .or(z.literal("*"))
    .default("http://localhost:3000"),

  // Logging
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace"])
    .default("info"),

  // Rate Limiting
  RATE_LIMIT_WINDOW_MS: z
    .string()
    .transform(Number)
    .pipe(z.number().min(60000))
    .default("900000"), // 15 minutes
  RATE_LIMIT_MAX_REQUESTS: z
    .string()
    .transform(Number)
    .pipe(z.number().min(1))
    .default("100"),

  // Production-specific
  TRUST_PROXY: z
    .string()
    .transform((val) => val === "true")
    .default("false"),
  SECURE_COOKIES: z
    .string()
    .transform((val) => val === "true")
    .default("false"),

  // Optional monitoring
  SENTRY_DSN: z.string().url().optional(),
  NEW_RELIC_LICENSE_KEY: z.string().optional(),
});

// Validate environment variables
const validatedEnv = envSchema.safeParse(process.env);

if (!validatedEnv.success) {
  console.error("❌ Environment validation failed:");
  validatedEnv.error.issues.forEach((issue) => {
    console.error(`  - ${issue.path.join(".")}: ${issue.message}`);
  });
  process.exit(1);
}

const env = validatedEnv.data;

export const config = {
  env: env.NODE_ENV,
  port: env.PORT,

  // Database
  mongodb: {
    uri: env.MONGODB_URI,
    options: {
      maxPoolSize: env.NODE_ENV === "production" ? 20 : 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      family: 4,
      bufferMaxEntries: 0,
      retryWrites: true,
      writeConcern: {
        w: "majority",
        j: true,
        wtimeout: 1000,
      },
    },
  },

  // JWT
  jwt: {
    accessSecret: env.JWT_ACCESS_SECRET,
    refreshSecret: env.JWT_REFRESH_SECRET,
    accessTtl: env.JWT_ACCESS_TTL,
    refreshTtl: env.JWT_REFRESH_TTL,
  },

  // Security
  security: {
    qrSignSecret: env.QR_SIGN_SECRET,
    bcryptRounds: env.BCRYPT_ROUNDS,
    trustProxy: env.TRUST_PROXY,
    secureCookies: env.SECURE_COOKIES,
  },

  // CORS
  cors: {
    origin: env.CORS_ORIGIN,
    credentials: true,
    maxAge: 86400, // 24 hours
  },

  // Rate Limiting
  rateLimit: {
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    maxRequests: env.RATE_LIMIT_MAX_REQUESTS,
  },

  // Logging
  log: {
    level: env.LOG_LEVEL,
    prettyPrint: env.NODE_ENV === "development",
  },

  // Monitoring (optional)
  monitoring: {
    sentryDsn: env.SENTRY_DSN,
    newRelicKey: env.NEW_RELIC_LICENSE_KEY,
  },

  // Feature flags
  features: {
    enableSwagger: env.NODE_ENV !== "production",
    enableMetrics: env.NODE_ENV === "production",
    enableProfiler: env.NODE_ENV === "development",
  },
};

/**
 * Type-safe environment variable validation
 *
 * Aligned with blink/apps/pay convention: @t3-oss/env-nextjs + Zod.
 * All environment variables used in the app are validated here at startup.
 * Import `env` instead of accessing `process.env` directly.
 *
 * @see https://github.com/GaloyMoney/blink/blob/main/apps/pay/env.ts
 * @module env
 */

import { createEnv } from "@t3-oss/env-nextjs"
import { z } from "zod"

export const env = createEnv({
  /**
   * Skip validation during `next build` (server vars aren't available at
   * build time) or in CI where secrets aren't injected.
   */
  skipValidation: process.env.SKIP_ENV_VALIDATION === "true" || process.env.CI === "true",

  server: {
    // --- Blink API / Wallet ---
    BLINK_API_URL: z.string().url().optional(),
    BLINK_ENVIRONMENT: z.enum(["production", "staging"]).default("production"),
    BLINKPOS_API_KEY: z.string().min(1).optional(),
    BLINKPOS_BTC_WALLET_ID: z.string().min(1).optional(),
    // Optional absolute ceiling (sats) on a single forward/tip payout from the
    // BlinkPOS intermediary wallet. Defense-in-depth; unset disables the check.
    BLINKPOS_MAX_FORWARD_SATS: z.coerce.number().int().positive().optional(),
    BLINK_WEBHOOK_SECRET: z.string().min(1).optional(),
    BLINK_STAGING_WEBHOOK_SECRET: z.string().min(1).optional(),
    // Unlocks the detailed /api/health view (X-Health-Token). Unset: public
    // body only (blink-wip#1690 item 3).
    HEALTH_TOKEN: z.string().min(16).optional(),
    // Bolt Card withdrawal reconciliation (blink-wip#1619): tick cadence
    // (ms; 0 disables), per-pass deadline (ms, kept below the interval), rows
    // per pass, and the age after which an unresolved withdrawal is reported.
    // Runtime consumers read these through lib/boltcard/reconcile-config.ts,
    // which falls back to defaults on invalid values instead of failing boot.
    BOLTCARD_RECONCILE_INTERVAL_MS: z.coerce.number().int().nonnegative().optional(),
    BOLTCARD_RECONCILE_PASS_TIMEOUT_MS: z.coerce.number().int().positive().optional(),
    BOLTCARD_RECONCILE_BATCH: z.coerce.number().int().positive().optional(),
    BOLTCARD_WITHDRAWAL_STALE_MINUTES: z.coerce.number().int().positive().optional(),

    // --- Database (PostgreSQL) ---
    DATABASE_URL: z.string().url().optional(),
    POSTGRES_HOST: z.string().default("localhost"),
    POSTGRES_PORT: z.coerce.number().int().positive().default(5432),
    POSTGRES_DB: z.string().default("blinkpos"),
    POSTGRES_USER: z.string().default("blinkpos"),
    POSTGRES_PASSWORD: z.string().default("blinkpos_dev_password"),

    // --- Redis ---
    REDIS_HOST: z.string().default("localhost"),
    REDIS_PORT: z.coerce.number().int().positive().default(6379),
    REDIS_PASSWORD: z.string().optional(),
    REDIS_DB: z.coerce.number().int().min(0).default(0),

    // --- Auth / Security ---
    JWT_SECRET: z.string().min(1),
    ENCRYPTION_KEY: z.string().min(1),
    // Read-only keys during a rotation, comma-separated, newest first
    // (lib/crypto/keyring.js, docs/encryption-key-rotation.md).
    ENCRYPTION_KEY_PREVIOUS: z.string().min(1).optional(),
    // "legacy" (default: rollback-safe writes) or "v2" (blink-wip#1587).
    ENCRYPTION_WRITE_FORMAT: z.enum(["legacy", "v2"]).optional(),
    // Public origin Nostr sign-in is bound to, read at runtime (lib/config/api.ts getAuthOrigin).
    APP_ORIGIN: z.string().url().optional(),

    // --- External Services ---
    CITRUSRATE_API_KEY: z.string().min(1).optional(),
    CITRUSRATE_BASE_URL: z.string().url().optional(),

    // --- Feature Flags ---
    ENABLE_HYBRID_STORAGE: z.enum(["true", "false"]).default("false"),

    // --- Logging ---
    LOGLEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace"])
      .default("info"),

    // --- Observability (OpenTelemetry) ---
    OTEL_EXPORTER_OTLP_ENDPOINT: z.string().url().optional(),
    TRACING_SERVICE_NAME: z.string().default("bbt"),
  },

  client: {
    NEXT_PUBLIC_BASE_URL: z.string().url().optional(),
    NEXT_PUBLIC_GIT_COMMIT: z.string().optional(),
    // Split Payments (tip splitting) requires the intermediate BlinkPOS escrow
    // account (compliance concern) and is disabled by default. Set to "true" to
    // re-enable the dormant escrow + forwarding path. See lib/config/features.ts.
    NEXT_PUBLIC_SPLIT_PAYMENTS_ENABLED: z.enum(["true", "false"]).optional(),
    // In-app password auth (password sign-in + create-account) is disabled by
    // default so sign-in is Nostr-only. Set to "true" to re-enable the dormant
    // in-app password UI. See lib/config/features.ts.
    NEXT_PUBLIC_ENABLE_PASSWORD_AUTH: z.enum(["true", "false"]).optional(),
  },

  runtimeEnv: {
    // Blink API
    BLINK_API_URL: process.env.BLINK_API_URL,
    BLINK_ENVIRONMENT: process.env.BLINK_ENVIRONMENT,
    BLINKPOS_API_KEY: process.env.BLINKPOS_API_KEY,
    BLINKPOS_BTC_WALLET_ID: process.env.BLINKPOS_BTC_WALLET_ID,
    BLINKPOS_MAX_FORWARD_SATS: process.env.BLINKPOS_MAX_FORWARD_SATS,
    BLINK_WEBHOOK_SECRET: process.env.BLINK_WEBHOOK_SECRET,
    BLINK_STAGING_WEBHOOK_SECRET: process.env.BLINK_STAGING_WEBHOOK_SECRET,
    HEALTH_TOKEN: process.env.HEALTH_TOKEN,
    BOLTCARD_RECONCILE_INTERVAL_MS: process.env.BOLTCARD_RECONCILE_INTERVAL_MS,
    BOLTCARD_RECONCILE_PASS_TIMEOUT_MS: process.env.BOLTCARD_RECONCILE_PASS_TIMEOUT_MS,
    BOLTCARD_RECONCILE_BATCH: process.env.BOLTCARD_RECONCILE_BATCH,
    BOLTCARD_WITHDRAWAL_STALE_MINUTES: process.env.BOLTCARD_WITHDRAWAL_STALE_MINUTES,

    // Database
    DATABASE_URL: process.env.DATABASE_URL,
    POSTGRES_HOST: process.env.POSTGRES_HOST,
    POSTGRES_PORT: process.env.POSTGRES_PORT,
    POSTGRES_DB: process.env.POSTGRES_DB,
    POSTGRES_USER: process.env.POSTGRES_USER,
    POSTGRES_PASSWORD: process.env.POSTGRES_PASSWORD,

    // Redis
    REDIS_HOST: process.env.REDIS_HOST,
    REDIS_PORT: process.env.REDIS_PORT,
    REDIS_PASSWORD: process.env.REDIS_PASSWORD,
    REDIS_DB: process.env.REDIS_DB,

    // Auth / Security
    JWT_SECRET: process.env.JWT_SECRET,
    ENCRYPTION_KEY: process.env.ENCRYPTION_KEY,
    ENCRYPTION_KEY_PREVIOUS: process.env.ENCRYPTION_KEY_PREVIOUS,
    ENCRYPTION_WRITE_FORMAT: process.env.ENCRYPTION_WRITE_FORMAT,
    APP_ORIGIN: process.env.APP_ORIGIN,

    // External Services
    CITRUSRATE_API_KEY: process.env.CITRUSRATE_API_KEY,
    CITRUSRATE_BASE_URL: process.env.CITRUSRATE_BASE_URL,

    // Feature Flags
    ENABLE_HYBRID_STORAGE: process.env.ENABLE_HYBRID_STORAGE,

    // Logging
    LOGLEVEL: process.env.LOGLEVEL,

    // Observability (OpenTelemetry)
    OTEL_EXPORTER_OTLP_ENDPOINT: process.env.OTEL_EXPORTER_OTLP_ENDPOINT,
    TRACING_SERVICE_NAME: process.env.TRACING_SERVICE_NAME,

    // Client
    NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
    NEXT_PUBLIC_GIT_COMMIT: process.env.NEXT_PUBLIC_GIT_COMMIT,
    NEXT_PUBLIC_SPLIT_PAYMENTS_ENABLED: process.env.NEXT_PUBLIC_SPLIT_PAYMENTS_ENABLED,
    NEXT_PUBLIC_ENABLE_PASSWORD_AUTH: process.env.NEXT_PUBLIC_ENABLE_PASSWORD_AUTH,
  },
})

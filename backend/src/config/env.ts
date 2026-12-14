import crypto from 'crypto';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const rawEnvSchema = z
  .object({
    PORT: z.coerce.number().int().positive().default(5000),
    MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/threeshots'),
    JWT_SECRET: z.string().optional(),
    GROQ_API_KEY: z.string().optional().default(''),
    GROQ_PLANNING_API_KEY: z.string().optional().default(''),
    GROQ_MODEL: z.string().min(1).default('openai/gpt-oss-120b'),
    FRONTEND_URL: z.string().min(1).default('http://localhost:5173'),
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    DEMO_ADMIN_PASSWORD: z.string().min(8).default('DemoAdmin@2026!'),
    DEMO_ORGANIZER_PASSWORD: z.string().min(8).default('DemoOrganizer@2026!'),
    ENABLE_DEMO_LOGIN: z
      .enum(['true', 'false'])
      .optional()
      .transform((v) => (v === undefined ? undefined : v === 'true')),
  })
  .superRefine((val, ctx) => {
    if (val.NODE_ENV === 'production') {
      if (
        !val.JWT_SECRET ||
        val.JWT_SECRET.length < 32 ||
        val.JWT_SECRET.includes('replace_with_a_strong')
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_SECRET'],
          message: 'Production requires an explicit JWT_SECRET of at least 32 characters',
        });
      }
    } else if (val.JWT_SECRET && val.JWT_SECRET.length < 16) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET must be at least 16 characters when provided',
      });
    }
  });

const parsed = rawEnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const data = parsed.data;

export const env = {
  ...data,
  // Generate an ephemeral per-process secret only outside production when omitted
  JWT_SECRET: data.JWT_SECRET || crypto.randomBytes(32).toString('hex'),
  ENABLE_DEMO_LOGIN:
    data.ENABLE_DEMO_LOGIN !== undefined ? data.ENABLE_DEMO_LOGIN : data.NODE_ENV !== 'production',
};

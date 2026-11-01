import { z } from "zod";
import { TransporterRoleSchema } from "../common/role.schema";

/** Self-registered organizations go through these states; CS-created ones are "approved". */
export const OnboardingStatusSchema = z.enum([
  "email_unverified",
  "documents_required",
  "submitted",
  "changes_requested",
  "rejected",
  "approved",
]);

/** POST /auth/login (captcha is single-use, TTL 120 s). */
export const LoginRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  role: TransporterRoleSchema,
  captcha_id: z.string().min(1),
  captcha_solution: z.string().min(1),
});

export const LoginResponseSchema = z.object({
  access_token: z.string(),
  refresh_token: z.string().optional(),
  token_type: z.string(),
  expires_in: z.number(),
  role: z.string(),
  organization_id: z.number().nullable().optional(),
  onboarding_status: OnboardingStatusSchema.optional(),
  organization_approved: z.boolean().optional(),
});

export type OnboardingStatus = z.infer<typeof OnboardingStatusSchema>;
export type LoginRequest = z.infer<typeof LoginRequestSchema>;
export type LoginResponse = z.infer<typeof LoginResponseSchema>;

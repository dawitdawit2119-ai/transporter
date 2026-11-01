import { z } from "zod";

/**
 * POST /auth/refresh and POST /auth/password-reset (signed-in change).
 * The refresh token rotates: a body token in the request gets a new
 * refresh_token back, which must replace the stored one.
 */
export const RefreshTokenResponseSchema = z.object({
  access_token: z.string(),
  refresh_token: z.string().optional(),
  token_type: z.string(),
  expires_in: z.number(),
  role: z.string().optional(),
  organization_id: z.number().nullable().optional(),
  message: z.string().optional(),
});

export type RefreshTokenResponse = z.infer<
  typeof RefreshTokenResponseSchema
>;

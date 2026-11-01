import { z } from "zod";
import { StatusSchema } from "../common/status.schema";

/** GET /auth/me (backend UserMeResponse). */
export const MeSchema = z.object({
  id: z.number(),
  username: z.string(),
  email: z.string().email(),
  phone: z.string().nullable().optional(),

  first_name: z.string().nullable().optional(),
  last_name: z.string().nullable().optional(),
  full_name: z.string().nullable().optional(),

  user_type: z.string(),
  status: StatusSchema.or(z.string()),

  organization_id: z.number().nullable().optional(),

  created_at: z.string(),
  updated_at: z.string().nullable().optional(),
});

export type Me = z.infer<typeof MeSchema>;

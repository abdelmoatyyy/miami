import { z } from "zod";

// Reports validation schemas
export const exportTicketsSchema = z.object({
  query: z.object({
    eventId: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, "Invalid event ID")
      .optional(),
    status: z.enum(["booked", "cancelled", "checked_in"]).optional(),
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
    format: z.enum(["csv"]).default("csv"),
  }),
});

export const exportAttendeesSchema = z.object({
  query: z.object({
    eventId: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, "Invalid event ID")
      .optional(),
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
    format: z.enum(["csv"]).default("csv"),
  }),
});

export const exportEventsSchema = z.object({
  query: z.object({
    status: z.enum(["upcoming", "active", "closed"]).optional(),
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
    format: z.enum(["csv"]).default("csv"),
  }),
});

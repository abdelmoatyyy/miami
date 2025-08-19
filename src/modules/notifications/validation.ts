import { z } from "zod";

// Notification validation schemas
export const getNotificationsSchema = z.object({
  query: z.object({
    type: z
      .enum([
        "EVENT_REMINDER",
        "TICKET_CONFIRMED",
        "TICKET_CANCELLED",
        "EVENT_UPDATED",
        "CHECK_IN_REMINDER",
      ])
      .optional(),
    unread: z
      .string()
      .transform((val) => val === "true")
      .optional(),
    page: z
      .string()
      .transform(Number)
      .pipe(z.number().int().min(1))
      .default("1"),
    limit: z
      .string()
      .transform(Number)
      .pipe(z.number().int().min(1).max(50))
      .default("20"),
  }),
});

export const createNotificationSchema = z.object({
  body: z.object({
    userId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid user ID"),
    type: z.enum([
      "EVENT_REMINDER",
      "TICKET_CONFIRMED",
      "TICKET_CANCELLED",
      "EVENT_UPDATED",
      "CHECK_IN_REMINDER",
    ]),
    title: z.string().min(1, "Title is required").max(100, "Title too long"),
    message: z
      .string()
      .min(1, "Message is required")
      .max(500, "Message too long"),
    scheduledAt: z.string().datetime().optional(),
    meta: z.record(z.any()).optional(),
  }),
});

export const markNotificationReadSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid notification ID"),
  }),
});

export const markAllReadSchema = z.object({
  body: z.object({
    type: z
      .enum([
        "EVENT_REMINDER",
        "TICKET_CONFIRMED",
        "TICKET_CANCELLED",
        "EVENT_UPDATED",
        "CHECK_IN_REMINDER",
      ])
      .optional(),
  }),
});

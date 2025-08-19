import { z } from "zod";

// Check-in validation schemas
export const scanQRSchema = z.object({
  body: z.object({
    qrPayload: z.string().min(1, "QR payload is required").trim(),
  }),
});

export const getCheckInsSchema = z.object({
  query: z.object({
    eventId: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, "Invalid event ID")
      .optional(),
    page: z
      .string()
      .transform(Number)
      .pipe(z.number().int().min(1))
      .default("1"),
    limit: z
      .string()
      .transform(Number)
      .pipe(z.number().int().min(1).max(100))
      .default("50"),
  }),
});

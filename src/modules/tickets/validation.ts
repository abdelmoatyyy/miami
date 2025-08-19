import { z } from "zod";

// Common schemas
const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ObjectId format");
const paginationSchema = z.object({
  page: z.string().transform(Number).pipe(z.number().int().min(1)).default("1"),
  limit: z
    .string()
    .transform(Number)
    .pipe(z.number().int().min(1).max(100))
    .default("20"),
});

// Booking validation with enhanced security
export const bookEventSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    seats: z
      .array(z.string().trim().min(1).max(10))
      .min(1, "At least one seat must be selected")
      .max(6, "Maximum 6 seats per booking")
      .refine((seats) => new Set(seats).size === seats.length, {
        message: "Duplicate seats not allowed",
      }),
  }),
});

// Ticket validation schemas
export const getMyTicketsSchema = z.object({
  query: z.object({
    ...paginationSchema.shape,
    status: z.enum(["booked", "cancelled", "checked_in"]).optional(),
  }),
});

export const getTicketSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
});

export const cancelTicketSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
});

// Enhanced ticket validation with stricter rules
export const validateTicketAccess = z
  .object({
    params: z.object({
      id: objectIdSchema,
    }),
  })
  .refine(async (data, ctx) => {
    // Additional validation can be added here
    return true;
  });

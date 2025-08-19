import { z } from "zod";
import dayjs from "dayjs";

// Common schemas
const venueSchema = z.object({
  name: z.string().min(1, "Venue name is required").max(100).trim(),
  address: z.string().max(200).trim().optional(),
});

const seatingSchema = z
  .object({
    type: z.enum(["linear", "grid"]),
    total: z.number().int().min(1, "Total seats must be at least 1"),
    grid: z
      .object({
        rows: z.number().int().min(1),
        cols: z.number().int().min(1),
        labels: z.array(z.array(z.string())).optional(),
      })
      .optional(),
  })
  .refine(
    (data) => {
      if (data.type === "grid") {
        return data.grid && data.grid.rows * data.grid.cols === data.total;
      }
      return true;
    },
    {
      message: "Grid dimensions must match total seats",
      path: ["grid"],
    }
  );

// Event creation schema
export const createEventSchema = z.object({
  body: z
    .object({
      title: z
        .string()
        .min(3, "Title must be at least 3 characters")
        .max(120, "Title must not exceed 120 characters")
        .trim(),
      description: z
        .string()
        .max(2000, "Description must not exceed 2000 characters")
        .trim()
        .optional(),
      startAt: z
        .string()
        .datetime("Invalid start date format")
        .refine(
          (date) => dayjs(date).isAfter(dayjs()),
          "Start date must be in the future"
        ),
      endAt: z.string().datetime("Invalid end date format").optional(),
      venue: venueSchema,
      price: z.number().min(0, "Price must be non-negative"),
      capacity: z.number().int().min(1, "Capacity must be at least 1"),
      seating: seatingSchema,
      tags: z.array(z.string().trim().max(50)).optional(),
      bannerUrl: z.string().url("Invalid banner URL").optional(),
    })
    .refine(
      (data) => {
        if (data.endAt) {
          return dayjs(data.endAt).isAfter(dayjs(data.startAt));
        }
        return true;
      },
      {
        message: "End date must be after start date",
        path: ["endAt"],
      }
    )
    .refine((data) => data.seating.total === data.capacity, {
      message: "Seating total must match capacity",
      path: ["seating"],
    }),
});

// Event update schema (all fields optional except validations)
export const updateEventSchema = z.object({
  body: z.object({
    title: z
      .string()
      .min(3, "Title must be at least 3 characters")
      .max(120, "Title must not exceed 120 characters")
      .trim()
      .optional(),
    description: z
      .string()
      .max(2000, "Description must not exceed 2000 characters")
      .trim()
      .optional(),
    startAt: z.string().datetime("Invalid start date format").optional(),
    endAt: z.string().datetime("Invalid end date format").optional(),
    venue: venueSchema.optional(),
    price: z.number().min(0, "Price must be non-negative").optional(),
    capacity: z.number().int().min(1, "Capacity must be at least 1").optional(),
    seating: seatingSchema.optional(),
    status: z.enum(["upcoming", "active", "closed"]).optional(),
    tags: z.array(z.string().trim().max(50)).optional(),
    bannerUrl: z.string().url("Invalid banner URL").optional(),
  }),
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid event ID"),
  }),
});

// Event query schema for filtering and pagination
export const getEventsSchema = z.object({
  query: z.object({
    search: z.string().trim().optional(),
    status: z.enum(["upcoming", "active", "closed"]).optional(),
    tags: z
      .string()
      .transform((val) => val.split(","))
      .optional(),
    startFrom: z.string().datetime().optional(),
    startTo: z.string().datetime().optional(),
    minPrice: z.string().transform(Number).optional(),
    maxPrice: z.string().transform(Number).optional(),
    page: z
      .string()
      .transform(Number)
      .pipe(z.number().int().min(1))
      .default("1"),
    limit: z
      .string()
      .transform(Number)
      .pipe(z.number().int().min(1).max(100))
      .default("10"),
    sort: z
      .enum([
        "startAt",
        "-startAt",
        "price",
        "-price",
        "createdAt",
        "-createdAt",
      ])
      .default("-createdAt"),
  }),
});

// Single event params schema
export const getEventSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid event ID"),
  }),
});

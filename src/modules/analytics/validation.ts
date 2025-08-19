import { z } from "zod";

// Analytics validation schemas
export const getOverviewSchema = z.object({
  query: z
    .object({
      range: z.enum(["7d", "30d", "custom"]).default("30d"),
      from: z.string().datetime().optional(),
      to: z.string().datetime().optional(),
    })
    .refine(
      (data) => {
        if (data.range === "custom") {
          return data.from && data.to;
        }
        return true;
      },
      {
        message: "Custom range requires both from and to dates",
        path: ["range"],
      }
    ),
});

export const getAttendeesSchema = z.object({
  query: z.object({
    group: z.enum(["age", "gender", "location", "interest"]).default("age"),
    range: z.enum(["7d", "30d", "custom"]).default("30d"),
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
  }),
});

export const getEventPopularitySchema = z.object({
  query: z.object({
    limit: z
      .string()
      .transform(Number)
      .pipe(z.number().int().min(1).max(50))
      .default("10"),
    range: z.enum(["7d", "30d", "custom"]).default("30d"),
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
  }),
});

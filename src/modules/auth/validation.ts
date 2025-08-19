import { z } from "zod";

// Auth validation schemas
export const registerSchema = z.object({
  body: z.object({
    name: z
      .string()
      .min(2, "Name must be at least 2 characters")
      .max(60, "Name must not exceed 60 characters")
      .trim(),
    email: z.string().email("Invalid email format").toLowerCase().trim(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/\d/, "Password must contain at least one number"),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email format").toLowerCase().trim(),
    password: z.string().min(1, "Password is required"),
  }),
});

export const refreshTokenSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(1, "Refresh token is required"),
  }),
});

// User profile update schema
export const updateProfileSchema = z.object({
  body: z.object({
    name: z
      .string()
      .min(2, "Name must be at least 2 characters")
      .max(60, "Name must not exceed 60 characters")
      .trim()
      .optional(),
    age: z
      .number()
      .int()
      .min(1, "Age must be at least 1")
      .max(120, "Age must not exceed 120")
      .optional(),
    gender: z.enum(["male", "female", "other"]).optional(),
    interests: z.array(z.string().trim()).optional(),
    location: z
      .string()
      .max(100, "Location must not exceed 100 characters")
      .trim()
      .optional(),
  }),
});

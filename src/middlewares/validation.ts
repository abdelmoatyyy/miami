import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import logger from "../config/logger.js";

export const validate = (schema: z.ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      schema.parse({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errors =
          error.errors?.map((err) => ({
            field: err.path.join("."),
            message: err.message,
          })) || [];

        logger.warn("Validation failed:", { errors, path: req.path });
        res.status(400).json({
          error: "Validation failed",
          details: errors,
        });
        return;
      }

      logger.error("Unexpected validation error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  };
};

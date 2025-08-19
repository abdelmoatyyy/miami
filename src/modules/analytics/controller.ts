import { Request, Response } from "express";
import { AnalyticsService } from "./service.js";
import logger from "../../config/logger.js";

export class AnalyticsController {
  static async getOverview(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user || req.user.role !== "ADMIN") {
        res.status(403).json({ error: "Admin access required" });
        return;
      }

      const analytics = await AnalyticsService.getOverview(req.query as any);

      res.json({
        success: true,
        data: analytics,
      });
    } catch (error) {
      logger.error("Get analytics overview failed:", error);
      res.status(500).json({
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch analytics overview",
      });
    }
  }

  static async getAttendees(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user || req.user.role !== "ADMIN") {
        res.status(403).json({ error: "Admin access required" });
        return;
      }

      const analytics = await AnalyticsService.getAttendeeAnalytics(
        req.query as any
      );

      res.json({
        success: true,
        data: analytics,
      });
    } catch (error) {
      logger.error("Get attendee analytics failed:", error);
      res.status(500).json({
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch attendee analytics",
      });
    }
  }

  static async getEventPopularity(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user || req.user.role !== "ADMIN") {
        res.status(403).json({ error: "Admin access required" });
        return;
      }

      const analytics = await AnalyticsService.getEventPopularity(
        req.query as any
      );

      res.json({
        success: true,
        data: analytics,
      });
    } catch (error) {
      logger.error("Get event popularity failed:", error);
      res.status(500).json({
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch event popularity",
      });
    }
  }
}

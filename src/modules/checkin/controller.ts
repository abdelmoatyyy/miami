import { Request, Response } from "express";
import { CheckInService } from "./service.js";
import logger from "../../config/logger.js";

export class CheckInController {
  static async scanQR(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      if (req.user.role !== "ADMIN") {
        res.status(403).json({ error: "Admin access required" });
        return;
      }

      const { qrPayload } = req.body;
      const result = await CheckInService.scanQR(qrPayload);

      res.json({
        success: true,
        data: result,
        message: result.isFirstCheckIn
          ? "Check-in successful"
          : "Already checked in",
      });
    } catch (error) {
      logger.error("QR scan failed:", error);
      res.status(400).json({
        error: error instanceof Error ? error.message : "QR scan failed",
      });
    }
  }

  static async getCheckInSummary(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user || req.user.role !== "ADMIN") {
        res.status(403).json({ error: "Admin access required" });
        return;
      }

      const { eventId } = req.params;
      const summary = await CheckInService.getCheckInSummary(eventId);

      res.json({
        success: true,
        data: summary,
      });
    } catch (error) {
      logger.error("Get check-in summary failed:", error);
      res.status(500).json({
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch check-in summary",
      });
    }
  }

  static async getCheckIns(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user || req.user.role !== "ADMIN") {
        res.status(403).json({ error: "Admin access required" });
        return;
      }

      const result = await CheckInService.getCheckIns(req.query as any);

      res.json({
        success: true,
        data: result.checkIns,
        pagination: result.pagination,
      });
    } catch (error) {
      logger.error("Get check-ins failed:", error);
      res.status(500).json({ error: "Failed to fetch check-ins" });
    }
  }
}

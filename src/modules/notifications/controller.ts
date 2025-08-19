import { Request, Response } from "express";
import { NotificationService } from "./service.js";
import logger from "../../config/logger.js";

export class NotificationController {
  static async getNotifications(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const result = await NotificationService.getUserNotifications(
        req.user.userId,
        req.query as any
      );

      res.json({
        success: true,
        data: result.notifications,
        pagination: result.pagination,
        unreadCount: result.unreadCount,
      });
    } catch (error) {
      logger.error("Get notifications failed:", error);
      res.status(500).json({ error: "Failed to fetch notifications" });
    }
  }

  static async markAsRead(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const { id } = req.params;
      const notification = await NotificationService.markAsRead(
        id,
        req.user.userId
      );

      if (!notification) {
        res.status(404).json({ error: "Notification not found" });
        return;
      }

      res.json({
        success: true,
        data: notification,
        message: "Notification marked as read",
      });
    } catch (error) {
      logger.error("Mark notification as read failed:", error);
      res.status(500).json({ error: "Failed to mark notification as read" });
    }
  }

  static async markAllAsRead(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const { type } = req.body;
      const count = await NotificationService.markAllAsRead(
        req.user.userId,
        type
      );

      res.json({
        success: true,
        data: { markedCount: count },
        message: `Marked ${count} notifications as read`,
      });
    } catch (error) {
      logger.error("Mark all notifications as read failed:", error);
      res.status(500).json({ error: "Failed to mark notifications as read" });
    }
  }

  static async createNotification(req: Request, res: Response): Promise<void> {
    try {
      const { userId, type, title, message, scheduledAt, meta } = req.body;

      const notification = await NotificationService.createNotification({
        userId,
        type,
        title,
        message,
        scheduledAt: scheduledAt ? new Date(scheduledAt) : new Date(),
        meta,
      });

      res.status(201).json({
        success: true,
        data: notification,
        message: "Notification created successfully",
      });

      logger.info(
        `Notification created: ${notification._id} for user ${userId}`
      );
    } catch (error) {
      logger.error("Create notification failed:", error);
      res.status(400).json({
        error:
          error instanceof Error
            ? error.message
            : "Failed to create notification",
      });
    }
  }
}

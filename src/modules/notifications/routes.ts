import { Router } from "express";
import { NotificationController } from "./controller.js";
import { validate } from "../../middlewares/validation.js";
import { requireAuth, requireAdmin } from "../../middlewares/auth.js";
import {
  getNotificationsSchema,
  markNotificationReadSchema,
  markAllReadSchema,
  createNotificationSchema,
} from "./validation.js";

const router = Router();

// All notification routes require authentication
router.get(
  "/",
  requireAuth,
  validate(getNotificationsSchema),
  NotificationController.getNotifications
);
router.post(
  "/",
  requireAdmin,
  validate(createNotificationSchema),
  NotificationController.createNotification
);
router.patch(
  "/:id/read",
  requireAuth,
  validate(markNotificationReadSchema),
  NotificationController.markAsRead
);
router.post(
  "/mark-all-read",
  requireAuth,
  validate(markAllReadSchema),
  NotificationController.markAllAsRead
);

export default router;

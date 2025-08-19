import { Router } from "express";
import { ReportsController } from "./controller.js";
import { validate } from "../../middlewares/validation.js";
import { requireAdmin } from "../../middlewares/auth.js";
import {
  exportTicketsSchema,
  exportAttendeesSchema,
  exportEventsSchema,
} from "./validation.js";

const router = Router();

// All report routes require admin access
router.get("/sales", requireAdmin, ReportsController.getSalesReport);
router.get("/attendance", requireAdmin, ReportsController.getAttendanceReport);
router.get(
  "/tickets",
  requireAdmin,
  validate(exportTicketsSchema),
  ReportsController.exportTickets
);
router.get(
  "/attendees",
  requireAdmin,
  validate(exportAttendeesSchema),
  ReportsController.exportAttendees
);
router.get(
  "/events",
  requireAdmin,
  validate(exportEventsSchema),
  ReportsController.exportEvents
);

export default router;

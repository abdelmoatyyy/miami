import { Router } from "express";
import { AnalyticsController } from "./controller.js";
import { validate } from "../../middlewares/validation.js";
import { requireAdmin } from "../../middlewares/auth.js";
import {
  getOverviewSchema,
  getAttendeesSchema,
  getEventPopularitySchema,
} from "./validation.js";

const router = Router();

// All analytics routes require admin access
router.get(
  "/overview",
  requireAdmin,
  validate(getOverviewSchema),
  AnalyticsController.getOverview
);
router.get(
  "/attendees",
  requireAdmin,
  validate(getAttendeesSchema),
  AnalyticsController.getAttendees
);
router.get(
  "/events/popular",
  requireAdmin,
  validate(getEventPopularitySchema),
  AnalyticsController.getEventPopularity
);
router.get(
  "/events/popularity",
  requireAdmin,
  validate(getEventPopularitySchema),
  AnalyticsController.getEventPopularity
);

export default router;

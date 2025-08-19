import { Router } from "express";
import { CheckInController } from "./controller.js";
import { validate } from "../../middlewares/validation.js";
import { requireAdmin } from "../../middlewares/auth.js";
import { scanQRSchema, getCheckInsSchema } from "./validation.js";

const router = Router();

// All check-in routes require admin access
router.post(
  "/scan",
  requireAdmin,
  validate(scanQRSchema),
  CheckInController.scanQR
);
router.get(
  "/",
  requireAdmin,
  validate(getCheckInsSchema),
  CheckInController.getCheckIns
);
router.get(
  "/events/:eventId/summary",
  requireAdmin,
  CheckInController.getCheckInSummary
);

export default router;

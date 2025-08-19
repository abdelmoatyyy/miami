import { Router } from "express";
import { TicketController } from "./controller.js";
import { validate } from "../../middlewares/validation.js";
import { requireAuth, requireAdmin } from "../../middlewares/auth.js";
import {
  getTicketSchema,
  cancelTicketSchema,
  getMyTicketsSchema,
} from "./validation.js";

const router = Router();

// Admin route to get all tickets
router.get("/", requireAdmin, TicketController.getAllTickets);

// All ticket routes require authentication
router.get(
  "/my",
  requireAuth,
  validate(getMyTicketsSchema),
  TicketController.getMyTickets
);
router.get(
  "/:id",
  requireAuth,
  validate(getTicketSchema),
  TicketController.getTicket
);
router.post(
  "/:id/cancel",
  requireAuth,
  validate(cancelTicketSchema),
  TicketController.cancelTicket
);
router.get(
  "/:id/qr",
  requireAuth,
  validate(getTicketSchema),
  TicketController.getTicketQR
);

export default router;

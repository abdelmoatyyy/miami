import { Router } from "express";
import { EventController } from "./controller.js";
import { TicketController } from "../tickets/controller.js";
import { validate } from "../../middlewares/validation.js";
import { requireAuth, requireAdmin } from "../../middlewares/auth.js";
import {
  createEventSchema,
  updateEventSchema,
  getEventsSchema,
  getEventSchema,
} from "./validation.js";
import { bookEventSchema } from "../tickets/validation.js";

const router = Router();

// Public routes
router.get("/", validate(getEventsSchema), EventController.getEvents);
router.get("/:id", validate(getEventSchema), EventController.getEvent);
router.get(
  "/:id/seats",
  validate(getEventSchema),
  EventController.getEventSeats
);

// User booking route
router.post(
  "/:id/book",
  requireAuth,
  validate(bookEventSchema),
  TicketController.bookTickets
);

// Admin-only routes
router.post(
  "/",
  requireAdmin,
  validate(createEventSchema),
  EventController.createEvent
);
router.patch(
  "/:id",
  requireAdmin,
  validate(updateEventSchema),
  EventController.updateEvent
);
router.delete(
  "/:id",
  requireAdmin,
  validate(getEventSchema),
  EventController.deleteEvent
);
router.get("/admin/my-events", requireAdmin, EventController.getMyEvents);

export default router;

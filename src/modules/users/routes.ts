import { Router } from "express";
import { UserController } from "./controller.js";
import { validate } from "../../middlewares/validation.js";
import { requireAuth, requireAdmin } from "../../middlewares/auth.js";
import { updateProfileSchema } from "../auth/validation.js";

const router = Router();

// Admin routes for user management
router.get("/", requireAdmin, UserController.getUsers);
router.get("/:id", requireAuth, UserController.getUserById);

// Protected routes
router.patch(
  "/me",
  requireAuth,
  validate(updateProfileSchema),
  UserController.updateProfile
);

export default router;

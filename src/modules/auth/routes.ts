import { Router } from "express";
import { AuthController } from "./controller.js";
import { validate } from "../../middlewares/validation.js";
import { requireAuth } from "../../middlewares/auth.js";
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
} from "./validation.js";

const router = Router();

// Public routes
router.post("/register", validate(registerSchema), AuthController.register);
router.post("/login", validate(loginSchema), AuthController.login);
router.post("/refresh", validate(refreshTokenSchema), AuthController.refresh);
router.post("/logout", AuthController.logout);

// Protected routes
router.get("/me", requireAuth, AuthController.getProfile);

export default router;

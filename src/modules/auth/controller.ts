import { Request, Response } from "express";
import { AuthService } from "./service.js";
import logger from "../../config/logger.js";

export class AuthController {
  static async register(req: Request, res: Response): Promise<void> {
    try {
      const { name, email, password } = req.body;
      const result = await AuthService.register({ name, email, password });

      res.status(201).json({
        success: true,
        data: result,
      });
    } catch (error) {
      logger.error("Registration failed:", error);
      res.status(400).json({
        error: error instanceof Error ? error.message : "Registration failed",
      });
    }
  }

  static async login(req: Request, res: Response): Promise<void> {
    try {
      const { email, password } = req.body;
      const result = await AuthService.login({ email, password });

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      logger.error("Login failed:", error);
      res.status(401).json({
        error: error instanceof Error ? error.message : "Login failed",
      });
    }
  }

  static async refresh(req: Request, res: Response): Promise<void> {
    try {
      const { refreshToken } = req.body;
      const result = await AuthService.refreshToken(refreshToken);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      logger.error("Token refresh failed:", error);
      res.status(401).json({
        error: error instanceof Error ? error.message : "Token refresh failed",
      });
    }
  }

  static async logout(req: Request, res: Response): Promise<void> {
    // In a production app, you might maintain a blacklist of tokens
    // For now, we'll just return success and let the client delete the tokens
    res.json({
      success: true,
      message: "Logged out successfully",
    });
  }

  static async getProfile(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const user = await AuthService.getUserProfile(req.user.userId);
      if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      res.json({
        success: true,
        data: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
          age: user.age,
          gender: user.gender,
          interests: user.interests,
          location: user.location,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        },
      });
    } catch (error) {
      logger.error("Get profile failed:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
}

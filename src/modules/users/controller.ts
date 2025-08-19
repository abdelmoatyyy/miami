import { Request, Response } from "express";
import { User } from "./model.js";
import logger from "../../config/logger.js";

export class UserController {
  static async getUsers(req: Request, res: Response): Promise<void> {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      const skip = (page - 1) * limit;

      const users = await User.find({}, "-passwordHash")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit);

      const total = await User.countDocuments();

      res.json({
        success: true,
        data: users.map((user) => ({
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
        })),
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
          hasNext: page * limit < total,
          hasPrev: page > 1,
        },
      });
    } catch (error) {
      logger.error("Failed to fetch users:", error);
      res.status(500).json({ error: "Failed to fetch users" });
    }
  }

  static async getUserById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const user = await User.findById(id, "-passwordHash");

      if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      // Allow users to view their own profile or admin to view any profile
      if (req.user?.userId !== id && req.user?.role !== "ADMIN") {
        res.status(403).json({ error: "Forbidden" });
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
      logger.error("Failed to fetch user:", error);
      res.status(500).json({ error: "Failed to fetch user" });
    }
  }

  static async updateProfile(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const updates = req.body;
      const user = await User.findByIdAndUpdate(
        req.user.userId,
        { $set: updates },
        { new: true, runValidators: true }
      );

      if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      logger.info(`User profile updated: ${user.email}`);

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
          updatedAt: user.updatedAt,
        },
      });
    } catch (error) {
      logger.error("Profile update failed:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
}

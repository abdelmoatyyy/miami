import { Request, Response } from "express";
import { EventService } from "./service.js";
import logger from "../../config/logger.js";

export class EventController {
  static async createEvent(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const event = await EventService.createEvent(req.body, req.user.userId);

      res.status(201).json({
        success: true,
        data: event,
      });
    } catch (error) {
      logger.error("Event creation failed:", error);
      res.status(400).json({
        error: error instanceof Error ? error.message : "Event creation failed",
      });
    }
  }

  static async getEvents(req: Request, res: Response): Promise<void> {
    try {
      const result = await EventService.getEvents(req.query as any);

      res.json({
        success: true,
        data: result.events,
        pagination: result.pagination,
      });
    } catch (error) {
      logger.error("Get events failed:", error);
      res.status(500).json({ error: "Failed to fetch events" });
    }
  }

  static async getEvent(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const event = await EventService.getEventById(id);

      if (!event) {
        res.status(404).json({ error: "Event not found" });
        return;
      }

      res.json({
        success: true,
        data: event,
      });
    } catch (error) {
      logger.error("Get event failed:", error);
      res.status(500).json({ error: "Failed to fetch event" });
    }
  }

  static async updateEvent(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const event = await EventService.updateEvent(id, req.body);

      if (!event) {
        res.status(404).json({ error: "Event not found" });
        return;
      }

      res.json({
        success: true,
        data: event,
      });
    } catch (error) {
      logger.error("Event update failed:", error);
      res.status(400).json({
        error: error instanceof Error ? error.message : "Event update failed",
      });
    }
  }

  static async deleteEvent(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const deleted = await EventService.deleteEvent(id);

      if (!deleted) {
        res.status(404).json({ error: "Event not found" });
        return;
      }

      res.json({
        success: true,
        message: "Event deleted successfully",
      });
    } catch (error) {
      logger.error("Event deletion failed:", error);
      res.status(400).json({
        error: error instanceof Error ? error.message : "Event deletion failed",
      });
    }
  }

  static async getEventSeats(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const seatAvailability = await EventService.getEventSeats(id);

      if (!seatAvailability) {
        res.status(404).json({ error: "Event not found" });
        return;
      }

      res.json({
        success: true,
        data: seatAvailability,
      });
    } catch (error) {
      logger.error("Get event seats failed:", error);
      res.status(500).json({ error: "Failed to fetch seat availability" });
    }
  }

  static async getMyEvents(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const events = await EventService.getEventsByCreator(
        req.user.userId,
        req.query as any
      );

      res.json({
        success: true,
        data: events,
      });
    } catch (error) {
      logger.error("Get my events failed:", error);
      res.status(500).json({ error: "Failed to fetch your events" });
    }
  }
}

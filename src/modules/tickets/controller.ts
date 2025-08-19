import { Request, Response } from "express";
import { TicketService } from "./service.js";
import { NotificationService } from "../notifications/service.js";
import logger from "../../config/logger.js";

export class TicketController {
  static async bookTickets(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const { id: eventId } = req.params;
      const { seats } = req.body;

      const result = await TicketService.bookTickets({
        eventId,
        userId: req.user.userId,
        seats,
      });

      // Create ticket confirmation notifications for each ticket
      const notificationPromises = result.tickets.map((ticket) =>
        NotificationService.createTicketConfirmedNotification(
          ticket._id.toString()
        )
      );
      await Promise.all(notificationPromises);

      res.status(201).json({
        success: true,
        data: {
          tickets: result.tickets,
          totalAmount: result.totalAmount,
          message: `Successfully booked ${result.tickets.length} ticket(s)`,
        },
      });
    } catch (error) {
      logger.error("Ticket booking failed:", error);
      res.status(400).json({
        error: error instanceof Error ? error.message : "Booking failed",
      });
    }
  }

  static async getMyTickets(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const result = await TicketService.getMyTickets(
        req.user.userId,
        req.query as any
      );

      res.json({
        success: true,
        data: result.tickets,
        pagination: result.pagination,
      });
    } catch (error) {
      logger.error("Get my tickets failed:", error);
      res.status(500).json({ error: "Failed to fetch tickets" });
    }
  }

  static async getTicket(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const { id } = req.params;

      // Users can only see their own tickets, admins can see any ticket
      const userId = req.user.role === "ADMIN" ? undefined : req.user.userId;
      const ticket = await TicketService.getTicketById(id, userId);

      if (!ticket) {
        res.status(404).json({ error: "Ticket not found" });
        return;
      }

      res.json({
        success: true,
        data: ticket,
      });
    } catch (error) {
      logger.error("Get ticket failed:", error);
      res.status(500).json({ error: "Failed to fetch ticket" });
    }
  }

  static async cancelTicket(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const { id } = req.params;
      const ticket = await TicketService.cancelTicket(id, req.user.userId);

      // Create ticket cancellation notification
      await NotificationService.createTicketCancelledNotification(id);

      res.json({
        success: true,
        data: ticket,
        message: "Ticket cancelled successfully",
      });
    } catch (error) {
      logger.error("Ticket cancellation failed:", error);
      res.status(400).json({
        error: error instanceof Error ? error.message : "Cancellation failed",
      });
    }
  }

  static async getTicketQR(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const { id } = req.params;
      const qrDataUrl = await TicketService.getTicketQR(id, req.user.userId);

      if (!qrDataUrl) {
        res
          .status(404)
          .json({ error: "QR code not found or ticket not valid" });
        return;
      }

      res.json({
        success: true,
        data: {
          qrCode: qrDataUrl,
        },
      });
    } catch (error) {
      logger.error("Get QR code failed:", error);
      res.status(500).json({ error: "Failed to fetch QR code" });
    }
  }

  static async getAllTickets(req: Request, res: Response): Promise<void> {
    try {
      const result = await TicketService.getAllTickets(req.query as any);

      res.json({
        success: true,
        data: result.tickets,
        pagination: result.pagination,
      });
    } catch (error) {
      logger.error("Get all tickets failed:", error);
      res.status(500).json({ error: "Failed to fetch tickets" });
    }
  }
}

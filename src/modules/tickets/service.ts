import mongoose from "mongoose";
import { Event } from "../events/model.js";
import { Ticket, ITicket } from "./model.js";
import { generateQRPayload, generateQRCode } from "../../utils/qr.js";
import logger from "../../config/logger.js";
import dayjs from "dayjs";

export interface BookingData {
  eventId: string;
  userId: string;
  seats: string[];
}

export interface BookingResult {
  tickets: ITicket[];
  totalAmount: number;
}

export class TicketService {
  static async bookTickets(data: BookingData): Promise<BookingResult> {
    const session = await mongoose.startSession();

    try {
      const result = await session.withTransaction(async () => {
        // 1. Get event and validate
        const event = await Event.findById(data.eventId).session(session);
        if (!event) {
          throw new Error("Event not found");
        }

        if (event.status === "closed") {
          throw new Error("Event is closed for booking");
        }

        if (dayjs().isAfter(dayjs(event.startAt))) {
          throw new Error("Cannot book tickets for past events");
        }

        // 2. Check seat availability
        const existingTickets = await Ticket.find({
          eventId: data.eventId,
          seatNo: { $in: data.seats },
          status: { $in: ["booked", "checked_in"] },
        }).session(session);

        if (existingTickets.length > 0) {
          const bookedSeats = existingTickets.map((t) => t.seatNo);
          throw new Error(`Seats already booked: ${bookedSeats.join(", ")}`);
        }

        // 3. Validate seats exist in event seating plan
        const validSeats = this.generateValidSeats(event.seating);
        const invalidSeats = data.seats.filter(
          (seat) => !validSeats.includes(seat)
        );
        if (invalidSeats.length > 0) {
          throw new Error(`Invalid seats: ${invalidSeats.join(", ")}`);
        }

        // 4. Create tickets with QR codes
        const tickets: ITicket[] = [];
        const totalAmount = data.seats.length * event.price;

        for (const seatNo of data.seats) {
          // Create ticket first to get ID
          const ticket = new Ticket({
            eventId: data.eventId,
            userId: data.userId,
            seatNo,
            pricePaid: event.price,
            status: "booked",
            qr: {
              payload: "", // Will be updated after save
            },
          });

          await ticket.save({ session });

          // Generate QR payload with ticket ID
          const qrPayload = generateQRPayload(
            ticket._id.toString(),
            data.eventId
          );
          const qrDataUrl = await generateQRCode(qrPayload);

          // Update ticket with QR data
          ticket.qr.payload = qrPayload;
          ticket.qr.pngDataUrl = qrDataUrl;
          await ticket.save({ session });

          tickets.push(ticket);
        }

        logger.info(
          `Tickets booked: ${tickets.length} tickets for event ${data.eventId} by user ${data.userId}`
        );

        return { tickets, totalAmount };
      });

      return result;
    } catch (error) {
      logger.error("Booking failed:", error);
      throw error;
    } finally {
      await session.endSession();
    }
  }

  static async getMyTickets(
    userId: string,
    query: { status?: string; page: number; limit: number }
  ) {
    const { status, page, limit } = query;
    const filter: any = { userId };

    if (status) {
      filter.status = status;
    }

    const skip = (page - 1) * limit;

    const [tickets, total] = await Promise.all([
      Ticket.find(filter)
        .populate("eventId", "title startAt venue price")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Ticket.countDocuments(filter),
    ]);

    return {
      tickets,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1,
      },
    };
  }

  static async getAllTickets(query: {
    status?: string;
    eventId?: string;
    page: number;
    limit: number;
  }) {
    const { status, eventId, page, limit } = query;
    const filter: any = {};

    if (status) {
      filter.status = status;
    }

    if (eventId) {
      filter.eventId = eventId;
    }

    const skip = (page - 1) * limit;

    const [tickets, total] = await Promise.all([
      Ticket.find(filter)
        .populate("eventId", "title startAt venue price")
        .populate("userId", "name email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Ticket.countDocuments(filter),
    ]);

    return {
      tickets,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1,
      },
    };
  }

  static async getTicketById(
    ticketId: string,
    userId?: string
  ): Promise<ITicket | null> {
    const filter: any = { _id: ticketId };

    // If userId provided, ensure user owns the ticket (for user access)
    if (userId) {
      filter.userId = userId;
    }

    return Ticket.findOne(filter).populate("eventId", "title startAt venue");
  }

  static async cancelTicket(
    ticketId: string,
    userId: string
  ): Promise<ITicket | null> {
    const ticket = await Ticket.findOne({ _id: ticketId, userId }).populate(
      "eventId"
    );

    if (!ticket) {
      throw new Error("Ticket not found");
    }

    if (ticket.status !== "booked") {
      throw new Error("Only booked tickets can be cancelled");
    }

    // Check cancellation policy (2 hours before event start)
    const event = ticket.eventId as any;
    const cancellationCutoff = dayjs(event.startAt).subtract(2, "hours");

    if (dayjs().isAfter(cancellationCutoff)) {
      throw new Error(
        "Tickets cannot be cancelled within 2 hours of event start"
      );
    }

    ticket.status = "cancelled";
    await ticket.save();

    logger.info(`Ticket cancelled: ${ticketId} by user ${userId}`);
    return ticket;
  }

  static async getTicketQR(
    ticketId: string,
    userId: string
  ): Promise<string | null> {
    const ticket = await Ticket.findOne({ _id: ticketId, userId });

    if (!ticket || ticket.status !== "booked") {
      return null;
    }

    // Regenerate QR if not cached
    if (!ticket.qr.pngDataUrl) {
      const qrDataUrl = await generateQRCode(ticket.qr.payload);
      ticket.qr.pngDataUrl = qrDataUrl;
      await ticket.save();
    }

    return ticket.qr.pngDataUrl;
  }

  private static generateValidSeats(seating: any): string[] {
    const seats: string[] = [];

    if (seating.type === "linear") {
      for (let i = 1; i <= seating.total; i++) {
        seats.push(i.toString());
      }
    } else if (seating.type === "grid" && seating.grid) {
      const { rows, cols, labels } = seating.grid;

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          if (labels && labels[row] && labels[row][col]) {
            seats.push(labels[row][col]);
          } else {
            const rowLabel = String.fromCharCode(65 + row); // A, B, C...
            seats.push(`${rowLabel}-${col + 1}`);
          }
        }
      }
    }

    return seats;
  }
}

import { Ticket, ITicket } from "../tickets/model.js";
import { Event } from "../events/model.js";
import { verifyQRPayload } from "../../utils/qr.js";
import logger from "../../config/logger.js";
import dayjs from "dayjs";

export interface CheckInResult {
  ticket: ITicket;
  attendee: {
    id: string;
    name: string;
    email: string;
  };
  event: {
    id: string;
    title: string;
    startAt: Date;
  };
  checkInTime: Date;
  isFirstCheckIn: boolean;
}

export interface CheckInSummary {
  eventId: string;
  eventTitle: string;
  totalTickets: number;
  checkedIn: number;
  pending: number;
  checkedInPercentage: number;
  recentCheckIns: Array<{
    ticketId: string;
    attendeeName: string;
    checkInTime: Date;
    seatNo: string;
  }>;
}

export class CheckInService {
  static async scanQR(qrPayload: string): Promise<CheckInResult> {
    // 1. Verify QR signature and decode payload
    const payload = verifyQRPayload(qrPayload);
    if (!payload) {
      throw new Error("Invalid QR code signature");
    }

    // 2. Find ticket by ID
    const ticket = await Ticket.findById(payload.tid)
      .populate("userId", "name email")
      .populate("eventId", "title startAt");

    if (!ticket) {
      throw new Error("Ticket not found");
    }

    // 3. Verify ticket belongs to the event in QR payload
    if (ticket.eventId._id.toString() !== payload.eid) {
      throw new Error("QR code does not match ticket event");
    }

    // 4. Check ticket status
    if (ticket.status === "cancelled") {
      throw new Error("Cannot check in cancelled ticket");
    }

    if (ticket.status === "checked_in") {
      // Return existing check-in info (idempotent)
      return {
        ticket,
        attendee: {
          id: ticket.userId._id.toString(),
          name: (ticket.userId as any).name,
          email: (ticket.userId as any).email,
        },
        event: {
          id: ticket.eventId._id.toString(),
          title: (ticket.eventId as any).title,
          startAt: (ticket.eventId as any).startAt,
        },
        checkInTime: ticket.checkInAt!,
        isFirstCheckIn: false,
      };
    }

    // 5. Verify event timing (can check in from 2 hours before start)
    const event = ticket.eventId as any;
    const earliestCheckIn = dayjs(event.startAt).subtract(2, "hours");

    if (dayjs().isBefore(earliestCheckIn)) {
      throw new Error(
        `Check-in opens at ${earliestCheckIn.format("YYYY-MM-DD HH:mm")}`
      );
    }

    // 6. Perform check-in
    const checkInTime = new Date();
    ticket.status = "checked_in";
    ticket.checkInAt = checkInTime;
    await ticket.save();

    logger.info(`Ticket checked in: ${ticket._id} for event ${payload.eid}`);

    return {
      ticket,
      attendee: {
        id: ticket.userId._id.toString(),
        name: (ticket.userId as any).name,
        email: (ticket.userId as any).email,
      },
      event: {
        id: event._id.toString(),
        title: event.title,
        startAt: event.startAt,
      },
      checkInTime,
      isFirstCheckIn: true,
    };
  }

  static async getCheckInSummary(eventId: string): Promise<CheckInSummary> {
    // Get event details
    const event = await Event.findById(eventId);
    if (!event) {
      throw new Error("Event not found");
    }

    // Get ticket statistics
    const [totalTickets, checkedInCount, recentCheckIns] = await Promise.all([
      Ticket.countDocuments({
        eventId,
        status: { $in: ["booked", "checked_in"] },
      }),
      Ticket.countDocuments({
        eventId,
        status: "checked_in",
      }),
      Ticket.find({
        eventId,
        status: "checked_in",
      })
        .populate("userId", "name")
        .sort({ checkInAt: -1 })
        .limit(10)
        .select("checkInAt seatNo userId"),
    ]);

    const pending = totalTickets - checkedInCount;
    const checkedInPercentage =
      totalTickets > 0 ? (checkedInCount / totalTickets) * 100 : 0;

    return {
      eventId: event._id.toString(),
      eventTitle: event.title,
      totalTickets,
      checkedIn: checkedInCount,
      pending,
      checkedInPercentage: Math.round(checkedInPercentage * 100) / 100,
      recentCheckIns: recentCheckIns.map((ticket) => ({
        ticketId: ticket._id.toString(),
        attendeeName: (ticket.userId as any).name,
        checkInTime: ticket.checkInAt!,
        seatNo: ticket.seatNo,
      })),
    };
  }

  static async getCheckIns(query: {
    eventId?: string;
    page: number;
    limit: number;
  }) {
    const { eventId, page, limit } = query;
    const filter: any = { status: "checked_in" };

    if (eventId) {
      filter.eventId = eventId;
    }

    const skip = (page - 1) * limit;

    const [checkIns, total] = await Promise.all([
      Ticket.find(filter)
        .populate("userId", "name email")
        .populate("eventId", "title startAt venue")
        .sort({ checkInAt: -1 })
        .skip(skip)
        .limit(limit),
      Ticket.countDocuments(filter),
    ]);

    return {
      checkIns,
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
}

import { Event } from "../events/model.js";
import { Ticket } from "../tickets/model.js";
import { User } from "../users/model.js";
import dayjs from "dayjs";

export interface ExportQuery {
  eventId?: string;
  status?: string;
  from?: string;
  to?: string;
  format: string;
}

export class ReportsService {
  static async exportTickets(query: ExportQuery): Promise<string> {
    const filter: any = {};

    // Build filter based on query parameters
    if (query.eventId) {
      filter.eventId = query.eventId;
    }

    if (query.status) {
      filter.status = query.status;
    }

    if (query.from || query.to) {
      filter.issuedAt = {};
      if (query.from) filter.issuedAt.$gte = new Date(query.from);
      if (query.to) filter.issuedAt.$lte = new Date(query.to);
    }

    // Fetch tickets with populated references
    const tickets = await Ticket.find(filter)
      .populate("eventId", "title startAt venue price")
      .populate("userId", "name email age gender location")
      .sort({ issuedAt: -1 })
      .lean();

    // Convert to CSV
    const headers = [
      "Ticket ID",
      "Event Title",
      "Event Start",
      "Venue",
      "Attendee Name",
      "Attendee Email",
      "Age",
      "Gender",
      "Location",
      "Seat Number",
      "Price Paid",
      "Status",
      "Issued At",
      "Check-in Time",
    ];

    const rows = tickets.map((ticket) => {
      const event = ticket.eventId as any;
      const user = ticket.userId as any;

      return [
        ticket._id.toString(),
        event?.title || "N/A",
        event?.startAt
          ? dayjs(event.startAt).format("YYYY-MM-DD HH:mm")
          : "N/A",
        event?.venue?.name || "N/A",
        user?.name || "N/A",
        user?.email || "N/A",
        user?.age || "N/A",
        user?.gender || "N/A",
        user?.location || "N/A",
        ticket.seatNo,
        ticket.pricePaid,
        ticket.status,
        dayjs(ticket.issuedAt).format("YYYY-MM-DD HH:mm"),
        ticket.checkInAt
          ? dayjs(ticket.checkInAt).format("YYYY-MM-DD HH:mm")
          : "N/A",
      ];
    });

    return this.arrayToCSV([headers, ...rows]);
  }

  static async exportAttendees(query: ExportQuery): Promise<string> {
    const ticketFilter: any = {
      status: { $in: ["booked", "checked_in"] },
    };

    if (query.eventId) {
      ticketFilter.eventId = query.eventId;
    }

    if (query.from || query.to) {
      ticketFilter.issuedAt = {};
      if (query.from) ticketFilter.issuedAt.$gte = new Date(query.from);
      if (query.to) ticketFilter.issuedAt.$lte = new Date(query.to);
    }

    // Get unique attendees
    const attendees = await Ticket.aggregate([
      { $match: ticketFilter },
      {
        $group: {
          _id: "$userId",
          totalTickets: { $sum: 1 },
          totalSpent: { $sum: "$pricePaid" },
          events: { $addToSet: "$eventId" },
          lastTicketDate: { $max: "$issuedAt" },
          checkedInTickets: {
            $sum: { $cond: [{ $eq: ["$status", "checked_in"] }, 1, 0] },
          },
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "user",
        },
      },
      { $unwind: "$user" },
      { $sort: { totalSpent: -1 } },
    ]);

    const headers = [
      "User ID",
      "Name",
      "Email",
      "Age",
      "Gender",
      "Location",
      "Interests",
      "Total Tickets",
      "Total Spent",
      "Events Attended",
      "Check-in Rate",
      "Last Ticket Date",
    ];

    const rows = attendees.map((attendee) => {
      const user = attendee.user;
      const checkInRate =
        attendee.totalTickets > 0
          ? Math.round(
              (attendee.checkedInTickets / attendee.totalTickets) * 100
            )
          : 0;

      return [
        user._id.toString(),
        user.name || "N/A",
        user.email || "N/A",
        user.age || "N/A",
        user.gender || "N/A",
        user.location || "N/A",
        user.interests ? user.interests.join("; ") : "N/A",
        attendee.totalTickets,
        attendee.totalSpent,
        attendee.events.length,
        `${checkInRate}%`,
        dayjs(attendee.lastTicketDate).format("YYYY-MM-DD HH:mm"),
      ];
    });

    return this.arrayToCSV([headers, ...rows]);
  }

  static async exportEvents(query: ExportQuery): Promise<string> {
    const filter: any = {};

    if (query.status) {
      filter.status = query.status;
    }

    if (query.from || query.to) {
      filter.startAt = {};
      if (query.from) filter.startAt.$gte = new Date(query.from);
      if (query.to) filter.startAt.$lte = new Date(query.to);
    }

    // Fetch events with ticket statistics
    const events = await Event.aggregate([
      { $match: filter },
      {
        $lookup: {
          from: "tickets",
          let: { eventId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$eventId", "$$eventId"] },
                status: { $in: ["booked", "checked_in"] },
              },
            },
          ],
          as: "tickets",
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "createdBy",
          foreignField: "_id",
          as: "creator",
        },
      },
      { $unwind: "$creator" },
      {
        $project: {
          title: 1,
          description: 1,
          startAt: 1,
          endAt: 1,
          venue: 1,
          price: 1,
          capacity: 1,
          status: 1,
          tags: 1,
          createdAt: 1,
          creatorName: "$creator.name",
          creatorEmail: "$creator.email",
          ticketsSold: { $size: "$tickets" },
          revenue: { $sum: "$tickets.pricePaid" },
          checkedIn: {
            $size: {
              $filter: {
                input: "$tickets",
                cond: { $eq: ["$$this.status", "checked_in"] },
              },
            },
          },
        },
      },
      {
        $addFields: {
          occupancyRate: {
            $multiply: [{ $divide: ["$ticketsSold", "$capacity"] }, 100],
          },
          checkInRate: {
            $cond: [
              { $gt: ["$ticketsSold", 0] },
              { $multiply: [{ $divide: ["$checkedIn", "$ticketsSold"] }, 100] },
              0,
            ],
          },
        },
      },
      { $sort: { startAt: -1 } },
    ]);

    const headers = [
      "Event ID",
      "Title",
      "Description",
      "Start Date",
      "End Date",
      "Venue",
      "Address",
      "Price",
      "Capacity",
      "Status",
      "Tags",
      "Creator Name",
      "Creator Email",
      "Tickets Sold",
      "Revenue",
      "Occupancy Rate",
      "Check-in Rate",
      "Created At",
    ];

    const rows = events.map((event) => [
      event._id.toString(),
      event.title,
      event.description || "N/A",
      dayjs(event.startAt).format("YYYY-MM-DD HH:mm"),
      event.endAt ? dayjs(event.endAt).format("YYYY-MM-DD HH:mm") : "N/A",
      event.venue?.name || "N/A",
      event.venue?.address || "N/A",
      event.price,
      event.capacity,
      event.status,
      event.tags ? event.tags.join("; ") : "N/A",
      event.creatorName,
      event.creatorEmail,
      event.ticketsSold,
      Math.round(event.revenue * 100) / 100,
      `${Math.round(event.occupancyRate * 100) / 100}%`,
      `${Math.round(event.checkInRate * 100) / 100}%`,
      dayjs(event.createdAt).format("YYYY-MM-DD HH:mm"),
    ]);

    return this.arrayToCSV([headers, ...rows]);
  }

  static async getSalesReport(query: any) {
    const { from, to, eventId } = query;

    // Build date filter
    const dateFilter: any = {};
    if (from || to) {
      dateFilter.issuedAt = {};
      if (from) dateFilter.issuedAt.$gte = new Date(from);
      if (to) dateFilter.issuedAt.$lte = new Date(to);
    }

    // Build event filter
    if (eventId) {
      dateFilter.eventId = eventId;
    }

    const salesData = await Ticket.aggregate([
      {
        $match: {
          ...dateFilter,
          status: { $in: ["booked", "checked_in"] },
        },
      },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$pricePaid" },
          totalTickets: { $sum: 1 },
          avgTicketPrice: { $avg: "$pricePaid" },
        },
      },
    ]);

    // Get sales by event
    const salesByEvent = await Ticket.aggregate([
      {
        $match: {
          ...dateFilter,
          status: { $in: ["booked", "checked_in"] },
        },
      },
      {
        $group: {
          _id: "$eventId",
          revenue: { $sum: "$pricePaid" },
          tickets: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: "events",
          localField: "_id",
          foreignField: "_id",
          as: "event",
        },
      },
      { $unwind: "$event" },
      {
        $project: {
          eventTitle: "$event.title",
          revenue: 1,
          tickets: 1,
        },
      },
      { $sort: { revenue: -1 } },
      { $limit: 10 },
    ]);

    return {
      summary: salesData[0] || {
        totalRevenue: 0,
        totalTickets: 0,
        avgTicketPrice: 0,
      },
      topEvents: salesByEvent,
    };
  }

  static async getAttendanceReport(query: any) {
    const { from, to, eventId } = query;

    // Build date filter
    const dateFilter: any = {};
    if (from || to) {
      const eventFilter: any = {};
      if (from) eventFilter.$gte = new Date(from);
      if (to) eventFilter.$lte = new Date(to);
      dateFilter.startAt = eventFilter;
    }

    // Build event filter
    if (eventId) {
      dateFilter._id = eventId;
    }

    const attendanceData = await Event.aggregate([
      { $match: dateFilter },
      {
        $lookup: {
          from: "tickets",
          let: { eventId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$eventId", "$$eventId"] },
                status: { $in: ["booked", "checked_in"] },
              },
            },
          ],
          as: "tickets",
        },
      },
      {
        $project: {
          title: 1,
          startAt: 1,
          capacity: 1,
          ticketsSold: { $size: "$tickets" },
          checkedIn: {
            $size: {
              $filter: {
                input: "$tickets",
                cond: { $eq: ["$$this.status", "checked_in"] },
              },
            },
          },
        },
      },
      {
        $addFields: {
          occupancyRate: {
            $multiply: [{ $divide: ["$ticketsSold", "$capacity"] }, 100],
          },
          attendanceRate: {
            $cond: [
              { $gt: ["$ticketsSold", 0] },
              { $multiply: [{ $divide: ["$checkedIn", "$ticketsSold"] }, 100] },
              0,
            ],
          },
        },
      },
      { $sort: { startAt: -1 } },
    ]);

    // Calculate overall stats
    const totalCapacity = attendanceData.reduce(
      (sum, event) => sum + event.capacity,
      0
    );
    const totalSold = attendanceData.reduce(
      (sum, event) => sum + event.ticketsSold,
      0
    );
    const totalCheckedIn = attendanceData.reduce(
      (sum, event) => sum + event.checkedIn,
      0
    );

    return {
      summary: {
        totalEvents: attendanceData.length,
        totalCapacity,
        totalSold,
        totalCheckedIn,
        overallOccupancy:
          totalCapacity > 0 ? (totalSold / totalCapacity) * 100 : 0,
        overallAttendance:
          totalSold > 0 ? (totalCheckedIn / totalSold) * 100 : 0,
      },
      events: attendanceData,
    };
  }

  private static arrayToCSV(data: any[][]): string {
    return data
      .map((row) =>
        row
          .map((field) => {
            // Escape quotes and wrap in quotes if contains comma, quote, or newline
            const stringField = String(field);
            if (
              stringField.includes(",") ||
              stringField.includes('"') ||
              stringField.includes("\n")
            ) {
              return `"${stringField.replace(/"/g, '""')}"`;
            }
            return stringField;
          })
          .join(",")
      )
      .join("\n");
  }
}

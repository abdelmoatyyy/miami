import { Event } from "../events/model.js";
import { Ticket } from "../tickets/model.js";
import { User } from "../users/model.js";
import dayjs from "dayjs";

export interface OverviewAnalytics {
  totalEvents: number;
  ticketsSold: number;
  totalRevenue: number;
  uniqueAttendees: number;
  averageTicketPrice: number;
  checkInRate: number;
  revenueByDay: Array<{ date: string; revenue: number; tickets: number }>;
  topEvents: Array<{ title: string; ticketsSold: number; revenue: number }>;
}

export interface AttendeeAnalytics {
  groupBy: string;
  buckets: Array<{
    label: string;
    count: number;
    percentage: number;
  }>;
  totalAttendees: number;
}

export interface EventPopularity {
  events: Array<{
    id: string;
    title: string;
    ticketsSold: number;
    capacity: number;
    occupancyRate: number;
    revenue: number;
    averagePrice: number;
    startAt: Date;
  }>;
  totalEvents: number;
}

export class AnalyticsService {
  static async getOverview(query: {
    range: string;
    from?: string;
    to?: string;
  }): Promise<OverviewAnalytics> {
    const dateRange = this.getDateRange(query);

    // Build aggregation pipeline for tickets within date range
    const ticketsPipeline = [
      {
        $match: {
          issuedAt: { $gte: dateRange.from, $lte: dateRange.to },
          status: { $in: ["booked", "checked_in"] },
        },
      },
      {
        $lookup: {
          from: "events",
          localField: "eventId",
          foreignField: "_id",
          as: "event",
        },
      },
      { $unwind: "$event" },
    ];

    const [
      ticketStats,
      uniqueAttendees,
      checkInStats,
      revenueByDay,
      topEvents,
    ] = await Promise.all([
      // Basic ticket statistics
      Ticket.aggregate([
        ...ticketsPipeline,
        {
          $group: {
            _id: null,
            totalTickets: { $sum: 1 },
            totalRevenue: { $sum: "$pricePaid" },
            averagePrice: { $avg: "$pricePaid" },
          },
        },
      ]),

      // Unique attendees count
      Ticket.aggregate([
        ...ticketsPipeline,
        {
          $group: {
            _id: "$userId",
            count: { $sum: 1 },
          },
        },
        {
          $group: {
            _id: null,
            uniqueAttendees: { $sum: 1 },
          },
        },
      ]),

      // Check-in rate
      Ticket.aggregate([
        ...ticketsPipeline,
        {
          $group: {
            _id: null,
            totalTickets: { $sum: 1 },
            checkedIn: {
              $sum: { $cond: [{ $eq: ["$status", "checked_in"] }, 1, 0] },
            },
          },
        },
      ]),

      // Revenue by day
      Ticket.aggregate([
        ...ticketsPipeline,
        {
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m-%d", date: "$issuedAt" },
            },
            revenue: { $sum: "$pricePaid" },
            tickets: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),

      // Top events by revenue
      Ticket.aggregate([
        ...ticketsPipeline,
        {
          $group: {
            _id: "$eventId",
            ticketsSold: { $sum: 1 },
            revenue: { $sum: "$pricePaid" },
            title: { $first: "$event.title" },
          },
        },
        { $sort: { revenue: -1 } },
        { $limit: 5 },
      ]),
    ]);

    // Count total events in the period
    const totalEvents = await Event.countDocuments({
      createdAt: { $gte: dateRange.from, $lte: dateRange.to },
    });

    const stats = ticketStats[0] || {
      totalTickets: 0,
      totalRevenue: 0,
      averagePrice: 0,
    };
    const checkIn = checkInStats[0] || { totalTickets: 0, checkedIn: 0 };
    const unique = uniqueAttendees[0] || { uniqueAttendees: 0 };

    return {
      totalEvents,
      ticketsSold: stats.totalTickets,
      totalRevenue: Math.round(stats.totalRevenue * 100) / 100,
      uniqueAttendees: unique.uniqueAttendees,
      averageTicketPrice: Math.round(stats.averagePrice * 100) / 100,
      checkInRate:
        checkIn.totalTickets > 0
          ? Math.round((checkIn.checkedIn / checkIn.totalTickets) * 10000) / 100
          : 0,
      revenueByDay: revenueByDay.map((day) => ({
        date: day._id,
        revenue: Math.round(day.revenue * 100) / 100,
        tickets: day.tickets,
      })),
      topEvents: topEvents.map((event) => ({
        title: event.title,
        ticketsSold: event.ticketsSold,
        revenue: Math.round(event.revenue * 100) / 100,
      })),
    };
  }

  static async getAttendeeAnalytics(query: {
    group: string;
    range: string;
    from?: string;
    to?: string;
  }): Promise<AttendeeAnalytics> {
    const dateRange = this.getDateRange(query);
    const { group } = query;

    // Get unique attendees within date range
    const attendeeIds = await Ticket.distinct("userId", {
      issuedAt: { $gte: dateRange.from, $lte: dateRange.to },
      status: { $in: ["booked", "checked_in"] },
    });

    if (attendeeIds.length === 0) {
      return {
        groupBy: group,
        buckets: [],
        totalAttendees: 0,
      };
    }

    let groupField: string;
    let defaultValue: string;

    switch (group) {
      case "age":
        const users = await User.find({ _id: { $in: attendeeIds } }, "age");
        const ageBuckets = this.createAgeBuckets(
          users.map((u) => u.age).filter(Boolean)
        );
        return {
          groupBy: "age",
          buckets: ageBuckets,
          totalAttendees: attendeeIds.length,
        };

      case "gender":
        groupField = "gender";
        defaultValue = "Not specified";
        break;

      case "location":
        groupField = "location";
        defaultValue = "Not specified";
        break;

      case "interest":
        const usersWithInterests = await User.find(
          { _id: { $in: attendeeIds } },
          "interests"
        );
        const interestBuckets = this.createInterestBuckets(usersWithInterests);
        return {
          groupBy: "interest",
          buckets: interestBuckets,
          totalAttendees: attendeeIds.length,
        };

      default:
        throw new Error("Invalid grouping field");
    }

    const results = await User.aggregate([
      { $match: { _id: { $in: attendeeIds } } },
      {
        $group: {
          _id: { $ifNull: [`$${groupField}`, defaultValue] },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
    ]);

    const buckets = results.map((result) => ({
      label: result._id,
      count: result.count,
      percentage: Math.round((result.count / attendeeIds.length) * 10000) / 100,
    }));

    return {
      groupBy: group,
      buckets,
      totalAttendees: attendeeIds.length,
    };
  }

  static async getEventPopularity(query: {
    limit: number;
    range: string;
    from?: string;
    to?: string;
  }): Promise<EventPopularity> {
    const dateRange = this.getDateRange(query);

    const events = await Event.aggregate([
      {
        $match: {
          startAt: { $gte: dateRange.from, $lte: dateRange.to },
        },
      },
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
          capacity: 1,
          startAt: 1,
          ticketsSold: { $size: "$tickets" },
          revenue: { $sum: "$tickets.pricePaid" },
          averagePrice: { $avg: "$tickets.pricePaid" },
        },
      },
      {
        $addFields: {
          occupancyRate: {
            $multiply: [{ $divide: ["$ticketsSold", "$capacity"] }, 100],
          },
        },
      },
      { $sort: { ticketsSold: -1 } },
      { $limit: query.limit },
    ]);

    const totalEvents = await Event.countDocuments({
      startAt: { $gte: dateRange.from, $lte: dateRange.to },
    });

    return {
      events: events.map((event) => ({
        id: event._id.toString(),
        title: event.title,
        ticketsSold: event.ticketsSold,
        capacity: event.capacity,
        occupancyRate: Math.round(event.occupancyRate * 100) / 100,
        revenue: Math.round(event.revenue * 100) / 100,
        averagePrice: Math.round((event.averagePrice || 0) * 100) / 100,
        startAt: event.startAt,
      })),
      totalEvents,
    };
  }

  private static getDateRange(query: {
    range: string;
    from?: string;
    to?: string;
  }) {
    const now = dayjs();

    if (query.range === "custom" && query.from && query.to) {
      return {
        from: dayjs(query.from).toDate(),
        to: dayjs(query.to).toDate(),
      };
    }

    if (query.range === "7d") {
      return {
        from: now.subtract(7, "days").toDate(),
        to: now.toDate(),
      };
    }

    // Default to 30d
    return {
      from: now.subtract(30, "days").toDate(),
      to: now.toDate(),
    };
  }

  private static createAgeBuckets(ages: number[]) {
    const buckets = {
      "18-24": 0,
      "25-34": 0,
      "35-44": 0,
      "45-54": 0,
      "55-64": 0,
      "65+": 0,
    };

    ages.forEach((age) => {
      if (age >= 18 && age <= 24) buckets["18-24"]++;
      else if (age >= 25 && age <= 34) buckets["25-34"]++;
      else if (age >= 35 && age <= 44) buckets["35-44"]++;
      else if (age >= 45 && age <= 54) buckets["45-54"]++;
      else if (age >= 55 && age <= 64) buckets["55-64"]++;
      else if (age >= 65) buckets["65+"]++;
    });

    const total = ages.length;
    return Object.entries(buckets).map(([label, count]) => ({
      label,
      count,
      percentage: total > 0 ? Math.round((count / total) * 10000) / 100 : 0,
    }));
  }

  private static createInterestBuckets(users: any[]) {
    const interestCounts: Record<string, number> = {};
    let totalInterests = 0;

    users.forEach((user) => {
      if (user.interests && Array.isArray(user.interests)) {
        user.interests.forEach((interest: string) => {
          interestCounts[interest] = (interestCounts[interest] || 0) + 1;
          totalInterests++;
        });
      }
    });

    return Object.entries(interestCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([label, count]) => ({
        label,
        count,
        percentage:
          totalInterests > 0
            ? Math.round((count / totalInterests) * 10000) / 100
            : 0,
      }));
  }
}

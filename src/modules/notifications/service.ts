import { Notification, INotification, NotificationType } from "./model.js";
import { Ticket } from "../tickets/model.js";
import { Event } from "../events/model.js";
import logger from "../../config/logger.js";
import dayjs from "dayjs";
import mongoose from "mongoose";

export interface CreateNotificationData {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  scheduledAt?: Date;
  meta?: Record<string, any>;
}

export interface NotificationQuery {
  type?: NotificationType;
  unread?: boolean;
  page: number;
  limit: number;
}

export class NotificationService {
  static async createNotification(
    data: CreateNotificationData
  ): Promise<INotification> {
    const notification = new Notification({
      ...data,
      userId: new mongoose.Types.ObjectId(data.userId),
    });

    await notification.save();
    logger.info(`Notification created: ${data.type} for user ${data.userId}`);
    return notification;
  }

  static async getUserNotifications(userId: string, query: NotificationQuery) {
    const { type, unread, page, limit } = query;
    const filter: any = { userId };

    if (type) {
      filter.type = type;
    }

    if (unread) {
      filter.readAt = { $exists: false };
    }

    const skip = (page - 1) * limit;

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ userId, readAt: { $exists: false } }),
    ]);

    return {
      notifications,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1,
      },
      unreadCount,
    };
  }

  static async markAsRead(
    notificationId: string,
    userId: string
  ): Promise<INotification | null> {
    const notification = await Notification.findOneAndUpdate(
      { _id: notificationId, userId },
      { readAt: new Date() },
      { new: true }
    );

    if (notification) {
      logger.info(
        `Notification marked as read: ${notificationId} by user ${userId}`
      );
    }

    return notification;
  }

  static async markAllAsRead(
    userId: string,
    type?: NotificationType
  ): Promise<number> {
    const filter: any = { userId, readAt: { $exists: false } };

    if (type) {
      filter.type = type;
    }

    const result = await Notification.updateMany(filter, {
      readAt: new Date(),
    });

    logger.info(
      `Marked ${result.modifiedCount} notifications as read for user ${userId}`
    );
    return result.modifiedCount;
  }

  // Ticket-related notifications
  static async createTicketConfirmedNotification(
    ticketId: string
  ): Promise<void> {
    const ticket = await Ticket.findById(ticketId)
      .populate("eventId", "title startAt venue")
      .populate("userId", "_id");

    if (!ticket) return;

    const event = ticket.eventId as any;

    await this.createNotification({
      userId: ticket.userId._id.toString(),
      type: "TICKET_CONFIRMED",
      title: "Ticket Confirmed",
      message: `Your ticket for "${event.title}" has been confirmed. Event starts on ${dayjs(event.startAt).format("MMM DD, YYYY at HH:mm")}.`,
      meta: {
        ticketId: ticket._id.toString(),
        eventId: event._id.toString(),
        seatNo: ticket.seatNo,
      },
    });
  }

  static async createTicketCancelledNotification(
    ticketId: string
  ): Promise<void> {
    const ticket = await Ticket.findById(ticketId)
      .populate("eventId", "title")
      .populate("userId", "_id");

    if (!ticket) return;

    const event = ticket.eventId as any;

    await this.createNotification({
      userId: ticket.userId._id.toString(),
      type: "TICKET_CANCELLED",
      title: "Ticket Cancelled",
      message: `Your ticket for "${event.title}" has been cancelled. Refund will be processed within 3-5 business days.`,
      meta: {
        ticketId: ticket._id.toString(),
        eventId: event._id.toString(),
      },
    });
  }

  // Event reminder scheduling
  static async scheduleEventReminders(): Promise<void> {
    const now = dayjs();
    const reminderTime = now.add(24, "hours");

    // Find events starting in 24 hours that haven't had reminders sent yet
    const upcomingEvents = await Event.find({
      startAt: {
        $gte: reminderTime.subtract(1, "hour").toDate(),
        $lte: reminderTime.add(1, "hour").toDate(),
      },
      status: { $in: ["upcoming", "active"] },
    });

    for (const event of upcomingEvents) {
      await this.createEventReminders(event._id.toString());
    }

    logger.info(
      `Processed event reminders for ${upcomingEvents.length} events`
    );
  }

  private static async createEventReminders(eventId: string): Promise<void> {
    // Get all attendees for this event who haven't been reminded yet
    const tickets = await Ticket.find({
      eventId,
      status: { $in: ["booked", "checked_in"] },
    }).populate("userId", "_id");

    const event = await Event.findById(eventId);
    if (!event) return;

    // Check which users already have reminders for this event
    const userIds = tickets.map((ticket) => (ticket.userId as any)._id);
    const existingReminders = await Notification.find({
      userId: { $in: userIds },
      type: "EVENT_REMINDER",
      "meta.eventId": eventId,
    }).distinct("userId");

    // Create reminders for users who don't have them yet
    const usersNeedingReminders = userIds.filter(
      (userId) =>
        !existingReminders.some(
          (reminderId) => reminderId.toString() === userId.toString()
        )
    );

    const reminderPromises = usersNeedingReminders.map((userId) =>
      this.createNotification({
        userId: userId.toString(),
        type: "EVENT_REMINDER",
        title: "Event Reminder",
        message: `"${event.title}" starts tomorrow at ${dayjs(event.startAt).format("HH:mm")}. Don't forget to check in when you arrive!`,
        scheduledAt: dayjs().toDate(),
        meta: {
          eventId: event._id.toString(),
          eventTitle: event.title,
          eventStartAt: event.startAt,
        },
      })
    );

    await Promise.all(reminderPromises);
    logger.info(
      `Created ${usersNeedingReminders.length} event reminders for event ${eventId}`
    );
  }

  static async createCheckInReminders(): Promise<void> {
    const now = dayjs();
    const reminderTime = now.add(2, "hours");

    // Find events starting in 2 hours
    const upcomingEvents = await Event.find({
      startAt: {
        $gte: reminderTime.subtract(30, "minutes").toDate(),
        $lte: reminderTime.add(30, "minutes").toDate(),
      },
      status: { $in: ["upcoming", "active"] },
    });

    for (const event of upcomingEvents) {
      // Get attendees who haven't checked in yet
      const pendingTickets = await Ticket.find({
        eventId: event._id,
        status: "booked",
      }).populate("userId", "_id");

      // Check which users already have check-in reminders
      const userIds = pendingTickets.map(
        (ticket) => (ticket.userId as any)._id
      );
      const existingReminders = await Notification.find({
        userId: { $in: userIds },
        type: "CHECK_IN_REMINDER",
        "meta.eventId": event._id.toString(),
        createdAt: { $gte: now.subtract(3, "hours").toDate() }, // Only check recent reminders
      }).distinct("userId");

      const usersNeedingReminders = userIds.filter(
        (userId) =>
          !existingReminders.some(
            (reminderId) => reminderId.toString() === userId.toString()
          )
      );

      const reminderPromises = usersNeedingReminders.map((userId) =>
        this.createNotification({
          userId: userId.toString(),
          type: "CHECK_IN_REMINDER",
          title: "Check-in Reminder",
          message: `"${event.title}" starts in 2 hours. Check-in is now open at ${event.venue.name}.`,
          meta: {
            eventId: event._id.toString(),
            eventTitle: event.title,
            eventStartAt: event.startAt,
            venueName: event.venue.name,
          },
        })
      );

      await Promise.all(reminderPromises);
      logger.info(
        `Created ${usersNeedingReminders.length} check-in reminders for event ${event._id}`
      );
    }
  }

  // Clean up old notifications (optional - keep last 30 days)
  static async cleanupOldNotifications(): Promise<void> {
    const cutoffDate = dayjs().subtract(30, "days").toDate();

    const result = await Notification.deleteMany({
      createdAt: { $lt: cutoffDate },
      readAt: { $exists: true }, // Only delete read notifications
    });

    logger.info(`Cleaned up ${result.deletedCount} old notifications`);
  }
}

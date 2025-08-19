import { Event, IEvent } from "./model.js";
import { Ticket } from "../tickets/model.js";
import logger from "../../config/logger.js";
import dayjs from "dayjs";
import mongoose from "mongoose";

export interface CreateEventData {
  title: string;
  description?: string;
  startAt: string;
  endAt?: string;
  venue: {
    name: string;
    address?: string;
  };
  price: number;
  capacity: number;
  seating: {
    type: "linear" | "grid";
    total: number;
    grid?: {
      rows: number;
      cols: number;
      labels?: string[][];
    };
  };
  tags?: string[];
  bannerUrl?: string;
}

export interface UpdateEventData extends Partial<CreateEventData> {
  status?: "upcoming" | "active" | "closed";
}

export interface EventQuery {
  search?: string;
  status?: "upcoming" | "active" | "closed";
  tags?: string[];
  startFrom?: string;
  startTo?: string;
  minPrice?: number;
  maxPrice?: number;
  page: number;
  limit: number;
  sort: string;
}

export interface SeatAvailability {
  eventId: string;
  capacity: number;
  bookedSeats: string[];
  availableSeats: string[];
  seating: {
    type: "linear" | "grid";
    total: number;
    grid?: {
      rows: number;
      cols: number;
      labels?: string[][];
    };
  };
}

export class EventService {
  static async createEvent(
    data: CreateEventData,
    createdBy: string
  ): Promise<IEvent> {
    const event = new Event({
      ...data,
      startAt: new Date(data.startAt),
      endAt: data.endAt ? new Date(data.endAt) : undefined,
      createdBy: new mongoose.Types.ObjectId(createdBy),
    });

    await event.save();
    logger.info(`Event created: ${event.title} by user ${createdBy}`);
    return event;
  }

  static async getEvents(query: EventQuery) {
    const {
      page,
      limit,
      sort,
      search,
      status,
      tags,
      startFrom,
      startTo,
      minPrice,
      maxPrice,
    } = query;

    // Build MongoDB query
    const filter: any = {};

    if (search) {
      filter.$text = { $search: search };
    }

    if (status) {
      filter.status = status;
    }

    if (tags && tags.length > 0) {
      filter.tags = { $in: tags };
    }

    if (startFrom || startTo) {
      filter.startAt = {};
      if (startFrom) filter.startAt.$gte = new Date(startFrom);
      if (startTo) filter.startAt.$lte = new Date(startTo);
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.price = {};
      if (minPrice !== undefined) filter.price.$gte = minPrice;
      if (maxPrice !== undefined) filter.price.$lte = maxPrice;
    }

    // Build sort object
    const sortField = sort.startsWith("-") ? sort.substring(1) : sort;
    const sortDirection = sort.startsWith("-") ? -1 : 1;
    const sortObj = { [sortField]: sortDirection };

    // Execute query with pagination
    const skip = (page - 1) * limit;

    const [events, total] = await Promise.all([
      Event.find(filter)
        .sort(sortObj)
        .skip(skip)
        .limit(limit)
        .populate("createdBy", "name email")
        .lean(),
      Event.countDocuments(filter),
    ]);

    return {
      events,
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

  static async getEventById(id: string): Promise<IEvent | null> {
    return Event.findById(id).populate("createdBy", "name email");
  }

  static async updateEvent(
    id: string,
    data: UpdateEventData
  ): Promise<IEvent | null> {
    const updateData: any = { ...data };

    if (data.startAt) {
      updateData.startAt = new Date(data.startAt);
    }

    if (data.endAt) {
      updateData.endAt = new Date(data.endAt);
    }

    const event = await Event.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true, runValidators: true }
    ).populate("createdBy", "name email");

    if (event) {
      logger.info(`Event updated: ${event.title} (${id})`);
    }

    return event;
  }

  static async deleteEvent(id: string): Promise<boolean> {
    // Check if event has any tickets
    const ticketCount = await Ticket.countDocuments({ eventId: id });

    if (ticketCount > 0) {
      throw new Error("Cannot delete event with existing tickets");
    }

    const result = await Event.findByIdAndDelete(id);

    if (result) {
      logger.info(`Event deleted: ${result.title} (${id})`);
      return true;
    }

    return false;
  }

  static async getEventSeats(
    eventId: string
  ): Promise<SeatAvailability | null> {
    const event = await Event.findById(eventId);
    if (!event) return null;

    // Get all booked seat numbers for this event
    const tickets = await Ticket.find(
      {
        eventId,
        status: { $in: ["booked", "checked_in"] },
      },
      "seatNo"
    ).lean();

    const bookedSeats = tickets.map((ticket) => ticket.seatNo);

    // Generate all possible seats based on seating configuration
    const allSeats = this.generateSeatNumbers(event.seating);
    const availableSeats = allSeats.filter(
      (seat) => !bookedSeats.includes(seat)
    );

    return {
      eventId: event._id.toString(),
      capacity: event.capacity,
      bookedSeats,
      availableSeats,
      seating: event.seating,
    };
  }

  private static generateSeatNumbers(seating: any): string[] {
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

  static async getEventsByCreator(
    creatorId: string,
    query?: Partial<EventQuery>
  ) {
    const filter: any = { createdBy: creatorId };

    if (query?.status) {
      filter.status = query.status;
    }

    return Event.find(filter)
      .sort({ createdAt: -1 })
      .limit(query?.limit || 50);
  }
}

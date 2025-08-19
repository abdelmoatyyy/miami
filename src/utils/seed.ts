import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { User } from "../modules/users/model.js";
import { Event } from "../modules/events/model.js";
import { Ticket } from "../modules/tickets/model.js";
import { NotificationService } from "../modules/notifications/service.js";
import { connectDatabase } from "../config/database.js";
import logger from "../config/logger.js";
import dayjs from "dayjs";

interface SeedOptions {
  users: number;
  events: number;
  ticketsPerEvent: number;
  cleanFirst: boolean;
}

export class DatabaseSeeder {
  private static readonly DEFAULT_PASSWORD = "Password123!";

  static async seed(
    options: SeedOptions = {
      users: 50,
      events: 20,
      ticketsPerEvent: 25,
      cleanFirst: true,
    }
  ): Promise<void> {
    logger.info("Starting database seeding...");

    try {
      await connectDatabase();

      if (options.cleanFirst) {
        await this.cleanDatabase();
      }

      // Create admin user
      const admin = await this.createAdminUser();
      logger.info(`Created admin user: ${admin.email}`);

      // Create regular users
      const users = await this.createUsers(options.users);
      logger.info(`Created ${users.length} regular users`);

      // Create events
      const events = await this.createEvents(
        admin._id.toString(),
        options.events
      );
      logger.info(`Created ${events.length} events`);

      // Create tickets
      let totalTickets = 0;
      for (const event of events) {
        const tickets = await this.createTicketsForEvent(
          event._id.toString(),
          users,
          Math.min(options.ticketsPerEvent, event.capacity)
        );
        totalTickets += tickets.length;
      }
      logger.info(`Created ${totalTickets} tickets`);

      // Create some sample notifications
      await this.createSampleNotifications(users.slice(0, 10));
      logger.info("Created sample notifications");

      logger.info("Database seeding completed successfully!");
    } catch (error) {
      logger.error("Database seeding failed:", error);
      throw error;
    }
  }

  private static async cleanDatabase(): Promise<void> {
    logger.info("Cleaning existing data...");
    await Promise.all([
      User.deleteMany({}),
      Event.deleteMany({}),
      Ticket.deleteMany({}),
    ]);
  }

  private static async createAdminUser() {
    const passwordHash = await bcrypt.hash(this.DEFAULT_PASSWORD, 12);

    return await User.create({
      name: "Admin User",
      email: "admin@eventxstudio.com",
      passwordHash,
      role: "ADMIN",
      age: 30,
      gender: "other",
      location: "Cairo, Egypt",
      interests: ["technology", "management", "events"],
    });
  }

  private static async createUsers(count: number) {
    const users = [];
    const passwordHash = await bcrypt.hash(this.DEFAULT_PASSWORD, 12);

    const names = [
      "Ahmed Hassan",
      "Fatima Al-Zahra",
      "Omar Khaled",
      "Yasmin Nour",
      "Mohamed Salah",
      "Nour El-Din",
      "Sara Ibrahim",
      "Karim Mostafa",
      "Layla Rashid",
      "Hassan Farouk",
      "Mona Sabry",
      "Tamer Hosny",
      "Rania Youssef",
      "Amr Diab",
      "Sherine Wagdy",
      "Adel Imam",
      "Yousra Ahmed",
      "Mahmoud Hemida",
      "Ghada Adel",
      "Sherif Mounir",
    ];

    const locations = [
      "Cairo, Egypt",
      "Alexandria, Egypt",
      "Giza, Egypt",
      "Luxor, Egypt",
      "Dubai, UAE",
      "Riyadh, Saudi Arabia",
      "Beirut, Lebanon",
      "Amman, Jordan",
      "Casablanca, Morocco",
      "Tunis, Tunisia",
    ];

    const interests = [
      "technology",
      "music",
      "sports",
      "art",
      "food",
      "travel",
      "photography",
      "reading",
      "movies",
      "gaming",
      "fitness",
      "business",
      "science",
      "culture",
      "history",
    ];

    for (let i = 0; i < count; i++) {
      const name = names[i % names.length];
      const email = `user${i + 1}@example.com`;

      const user = await User.create({
        name: `${name} ${i + 1}`,
        email,
        passwordHash,
        role: "USER",
        age: Math.floor(Math.random() * 50) + 18,
        gender: ["male", "female", "other"][Math.floor(Math.random() * 3)],
        location: locations[Math.floor(Math.random() * locations.length)],
        interests: this.getRandomSubset(
          interests,
          Math.floor(Math.random() * 5) + 1
        ),
      });

      users.push(user);
    }

    return users;
  }

  private static async createEvents(adminId: string, count: number) {
    const events = [];

    const eventTitles = [
      "Tech Conference 2025",
      "Music Festival",
      "Art Exhibition",
      "Food Festival",
      "Business Summit",
      "Startup Pitch Night",
      "Photography Workshop",
      "Film Screening",
      "Comedy Show",
      "Dance Competition",
      "Sports Tournament",
      "Book Fair",
      "Science Symposium",
      "Cultural Festival",
      "Gaming Convention",
      "Fashion Show",
      "Charity Gala",
      "Product Launch",
      "Networking Event",
      "Training Workshop",
    ];

    const venues = [
      {
        name: "Cairo International Convention Center",
        address: "New Cairo, Egypt",
      },
      { name: "Alexandria Library", address: "Alexandria, Egypt" },
      { name: "Opera House", address: "Zamalek, Cairo" },
      { name: "AUC Tahrir Campus", address: "Downtown Cairo" },
      { name: "Smart Village", address: "6th of October City" },
      { name: "City Stars Mall", address: "Nasr City, Cairo" },
      { name: "Mall of Arabia", address: "6th of October City" },
      { name: "Four Seasons Hotel", address: "Garden City, Cairo" },
    ];

    const tags = [
      "technology",
      "music",
      "art",
      "food",
      "business",
      "entertainment",
      "education",
      "culture",
      "sports",
      "networking",
      "charity",
      "fashion",
    ];

    for (let i = 0; i < count; i++) {
      const startDate = dayjs().add(Math.floor(Math.random() * 90) + 1, "days");
      const duration = Math.floor(Math.random() * 8) + 2; // 2-10 hours

      let capacity = [50, 100, 200, 500, 1000][Math.floor(Math.random() * 5)];
      const seatingType = Math.random() > 0.5 ? "grid" : "linear";

      let seating;
      if (seatingType === "grid") {
        // Calculate proper grid dimensions that multiply to capacity
        const rows = Math.ceil(Math.sqrt(capacity));
        const cols = Math.ceil(capacity / rows);
        const actualTotal = rows * cols;

        seating = {
          type: "grid" as const,
          total: actualTotal, // Use the calculated total that matches rows * cols
          grid: { rows, cols },
        };

        // Update capacity to match the grid total
        capacity = actualTotal;
      } else {
        seating = {
          type: "linear" as const,
          total: capacity,
        };
      }

      const event = await Event.create({
        title: `${eventTitles[i % eventTitles.length]} ${i + 1}`,
        description: `An exciting ${eventTitles[i % eventTitles.length].toLowerCase()} featuring industry experts and networking opportunities.`,
        startAt: startDate.toDate(),
        endAt: startDate.add(duration, "hours").toDate(),
        venue: venues[Math.floor(Math.random() * venues.length)],
        price: Math.floor(Math.random() * 500) + 50, // 50-550 EGP
        capacity,
        seating,
        status: startDate.isAfter(dayjs()) ? "upcoming" : "active",
        tags: this.getRandomSubset(tags, Math.floor(Math.random() * 3) + 1),
        createdBy: new mongoose.Types.ObjectId(adminId),
      });

      events.push(event);
    }

    return events;
  }

  private static async createTicketsForEvent(
    eventId: string,
    users: any[],
    maxTickets: number
  ) {
    const tickets = [];
    const event = await Event.findById(eventId);
    if (!event) return tickets;

    const shuffledUsers = users.sort(() => 0.5 - Math.random());
    const numTickets = Math.min(maxTickets, shuffledUsers.length);

    for (let i = 0; i < numTickets; i++) {
      const user = shuffledUsers[i];
      let seatNo: string;

      if (event.seating.type === "grid" && event.seating.grid) {
        const row = Math.floor(i / event.seating.grid.cols);
        const col = i % event.seating.grid.cols;
        const rowLabel = String.fromCharCode(65 + row); // A, B, C, etc.
        seatNo = `${rowLabel}-${col + 1}`;
      } else {
        seatNo = (i + 1).toString();
      }

      // Random status distribution: 70% booked, 20% checked_in, 10% cancelled
      const statusRand = Math.random();
      let status: "booked" | "cancelled" | "checked_in";
      if (statusRand < 0.7) status = "booked";
      else if (statusRand < 0.9) status = "checked_in";
      else status = "cancelled";

      const ticket = await Ticket.create({
        eventId: new mongoose.Types.ObjectId(eventId),
        userId: user._id,
        seatNo,
        pricePaid: event.price,
        status,
        qr: {
          payload: `dummy-qr-${eventId}-${user._id}-${i}`,
          pngDataUrl:
            "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
        },
        issuedAt: dayjs()
          .subtract(Math.floor(Math.random() * 30), "days")
          .toDate(),
        ...(status === "checked_in" && {
          checkInAt: dayjs(event.startAt)
            .subtract(Math.floor(Math.random() * 60), "minutes")
            .toDate(),
        }),
      });

      tickets.push(ticket);
    }

    return tickets;
  }

  private static async createSampleNotifications(users: any[]) {
    const notificationTypes = [
      "EVENT_REMINDER",
      "TICKET_CONFIRMED",
      "CHECK_IN_REMINDER",
    ] as const;

    for (const user of users) {
      for (let i = 0; i < 3; i++) {
        const type =
          notificationTypes[
            Math.floor(Math.random() * notificationTypes.length)
          ];

        await NotificationService.createNotification({
          userId: user._id.toString(),
          type,
          title: `Sample ${type.replace("_", " ")}`,
          message: `This is a sample notification of type ${type}`,
          scheduledAt: dayjs()
            .subtract(Math.floor(Math.random() * 7), "days")
            .toDate(),
          meta: {
            eventId: new mongoose.Types.ObjectId().toString(),
            sample: true,
          },
        });
      }
    }
  }

  private static getRandomSubset<T>(array: T[], count: number): T[] {
    const shuffled = array.sort(() => 0.5 - Math.random());
    return shuffled.slice(0, count);
  }
}

// CLI interface
if (import.meta.url === `file://${process.argv[1]}`) {
  const options = {
    users: parseInt(process.argv[2]) || 50,
    events: parseInt(process.argv[3]) || 20,
    ticketsPerEvent: parseInt(process.argv[4]) || 25,
    cleanFirst: process.argv[5] !== "false",
  };

  DatabaseSeeder.seed(options)
    .then(() => {
      logger.info("Seeding completed successfully");
      process.exit(0);
    })
    .catch((error) => {
      logger.error("Seeding failed:", error);
      process.exit(1);
    });
}

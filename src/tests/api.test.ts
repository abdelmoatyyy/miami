import request from "supertest";
import app from "../../app.js";
import { User } from "../../modules/users/model.js";
import { Event } from "../../modules/events/model.js";
import { Ticket } from "../../modules/tickets/model.js";
import { JwtService } from "../../utils/jwt.js";
import bcrypt from "bcrypt";
import mongoose from "mongoose";

describe("Auth API", () => {
  describe("POST /api/v1/auth/register", () => {
    it("should register a new user successfully", async () => {
      const userData = {
        name: "Test User",
        email: "test@example.com",
        password: "Password123!",
      };

      const response = await request(app)
        .post("/api/v1/auth/register")
        .send(userData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.user.email).toBe(userData.email);
      expect(response.body.data.accessToken).toBeDefined();
      expect(response.body.data.refreshToken).toBeDefined();
    });

    it("should reject duplicate email registration", async () => {
      const userData = {
        name: "Test User",
        email: "test@example.com",
        password: "Password123!",
      };

      // First registration
      await request(app)
        .post("/api/v1/auth/register")
        .send(userData)
        .expect(201);

      // Duplicate registration
      await request(app)
        .post("/api/v1/auth/register")
        .send(userData)
        .expect(400);
    });

    it("should validate password requirements", async () => {
      const userData = {
        name: "Test User",
        email: "test@example.com",
        password: "weak",
      };

      await request(app)
        .post("/api/v1/auth/register")
        .send(userData)
        .expect(400);
    });
  });

  describe("POST /api/v1/auth/login", () => {
    beforeEach(async () => {
      const passwordHash = await bcrypt.hash("Password123!", 12);
      await User.create({
        name: "Test User",
        email: "test@example.com",
        passwordHash,
        role: "USER",
      });
    });

    it("should login with valid credentials", async () => {
      const response = await request(app)
        .post("/api/v1/auth/login")
        .send({
          email: "test@example.com",
          password: "Password123!",
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.accessToken).toBeDefined();
      expect(response.body.data.refreshToken).toBeDefined();
    });

    it("should reject invalid credentials", async () => {
      await request(app)
        .post("/api/v1/auth/login")
        .send({
          email: "test@example.com",
          password: "wrongpassword",
        })
        .expect(401);
    });
  });
});

describe("Events API", () => {
  let adminToken: string;
  let userToken: string;
  let adminUser: any;

  beforeEach(async () => {
    // Create admin user
    const adminPasswordHash = await bcrypt.hash("Password123!", 12);
    adminUser = await User.create({
      name: "Admin User",
      email: "admin@example.com",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
    });

    // Create regular user
    const userPasswordHash = await bcrypt.hash("Password123!", 12);
    const user = await User.create({
      name: "Regular User",
      email: "user@example.com",
      passwordHash: userPasswordHash,
      role: "USER",
    });

    adminToken = JwtService.generateAccessToken({
      userId: adminUser._id.toString(),
      role: adminUser.role,
    });

    userToken = JwtService.generateAccessToken({
      userId: user._id.toString(),
      role: user.role,
    });
  });

  describe("POST /api/v1/events", () => {
    it("should create event as admin", async () => {
      const eventData = {
        title: "Test Event",
        description: "A test event",
        startAt: new Date(Date.now() + 86400000).toISOString(),
        venue: { name: "Test Venue", address: "Test Address" },
        price: 100,
        capacity: 50,
        seating: { type: "linear", total: 50 },
      };

      const response = await request(app)
        .post("/api/v1/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send(eventData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe(eventData.title);
    });

    it("should reject event creation by regular user", async () => {
      const eventData = {
        title: "Test Event",
        startAt: new Date(Date.now() + 86400000).toISOString(),
        venue: { name: "Test Venue" },
        price: 100,
        capacity: 50,
        seating: { type: "linear", total: 50 },
      };

      await request(app)
        .post("/api/v1/events")
        .set("Authorization", `Bearer ${userToken}`)
        .send(eventData)
        .expect(403);
    });
  });

  describe("GET /api/v1/events", () => {
    beforeEach(async () => {
      await Event.create({
        title: "Public Event",
        startAt: new Date(Date.now() + 86400000),
        venue: { name: "Test Venue" },
        price: 100,
        capacity: 50,
        seating: { type: "linear", total: 50 },
        status: "upcoming",
        createdBy: adminUser._id,
      });
    });

    it("should list events without authentication", async () => {
      const response = await request(app).get("/api/v1/events").expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.length).toBe(1);
    });

    it("should support pagination", async () => {
      const response = await request(app)
        .get("/api/v1/events?page=1&limit=10")
        .expect(200);

      expect(response.body.pagination).toBeDefined();
      expect(response.body.pagination.page).toBe(1);
    });
  });
});

describe("Booking API", () => {
  let userToken: string;
  let event: any;
  let user: any;

  beforeEach(async () => {
    // Create admin user
    const adminPasswordHash = await bcrypt.hash("Password123!", 12);
    const adminUser = await User.create({
      name: "Admin User",
      email: "admin@example.com",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
    });

    // Create regular user
    const userPasswordHash = await bcrypt.hash("Password123!", 12);
    user = await User.create({
      name: "Regular User",
      email: "user@example.com",
      passwordHash: userPasswordHash,
      role: "USER",
    });

    userToken = JwtService.generateAccessToken({
      userId: user._id.toString(),
      role: user.role,
    });

    // Create event
    event = await Event.create({
      title: "Test Event",
      startAt: new Date(Date.now() + 86400000),
      venue: { name: "Test Venue" },
      price: 100,
      capacity: 50,
      seating: { type: "linear", total: 50 },
      status: "upcoming",
      createdBy: adminUser._id,
    });
  });

  describe("POST /api/v1/events/:id/book", () => {
    it("should book tickets successfully", async () => {
      const response = await request(app)
        .post(`/api/v1/events/${event._id}/book`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ seats: ["1", "2"] })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.tickets.length).toBe(2);
    });

    it("should prevent double booking same seat", async () => {
      // First booking
      await request(app)
        .post(`/api/v1/events/${event._id}/book`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ seats: ["1"] })
        .expect(201);

      // Attempt to book same seat again
      await request(app)
        .post(`/api/v1/events/${event._id}/book`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ seats: ["1"] })
        .expect(400);
    });

    it("should enforce seat limit per booking", async () => {
      const seats = Array.from({ length: 7 }, (_, i) => (i + 1).toString());

      await request(app)
        .post(`/api/v1/events/${event._id}/book`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ seats })
        .expect(400);
    });
  });
});

describe("Check-in API", () => {
  let adminToken: string;
  let ticket: any;

  beforeEach(async () => {
    // Create admin user
    const adminPasswordHash = await bcrypt.hash("Password123!", 12);
    const adminUser = await User.create({
      name: "Admin User",
      email: "admin@example.com",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
    });

    adminToken = JwtService.generateAccessToken({
      userId: adminUser._id.toString(),
      role: adminUser.role,
    });

    // Create user
    const userPasswordHash = await bcrypt.hash("Password123!", 12);
    const user = await User.create({
      name: "Regular User",
      email: "user@example.com",
      passwordHash: userPasswordHash,
      role: "USER",
    });

    // Create event
    const event = await Event.create({
      title: "Test Event",
      startAt: new Date(Date.now() + 86400000),
      venue: { name: "Test Venue" },
      price: 100,
      capacity: 50,
      seating: { type: "linear", total: 50 },
      status: "upcoming",
      createdBy: adminUser._id,
    });

    // Create ticket
    ticket = await Ticket.create({
      eventId: event._id,
      userId: user._id,
      seatNo: "1",
      pricePaid: 100,
      status: "booked",
      qr: {
        payload: "test-qr-payload",
      },
      issuedAt: new Date(),
    });
  });

  describe("POST /api/v1/checkin/scan", () => {
    it("should check in valid ticket", async () => {
      const response = await request(app)
        .post("/api/v1/checkin/scan")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ qrPayload: "test-qr-payload" })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe("checked_in");
    });

    it("should reject check-in by non-admin", async () => {
      const userPasswordHash = await bcrypt.hash("Password123!", 12);
      const user = await User.create({
        name: "Regular User 2",
        email: "user2@example.com",
        passwordHash: userPasswordHash,
        role: "USER",
      });

      const userToken = JwtService.generateAccessToken({
        userId: user._id.toString(),
        role: user.role,
      });

      await request(app)
        .post("/api/v1/checkin/scan")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ qrPayload: "test-qr-payload" })
        .expect(403);
    });
  });
});

import swaggerJsdoc from "swagger-jsdoc";
import { config } from "./index.js";

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "EventX Studio API",
      version: "1.0.0",
      description:
        "Comprehensive event management API with ticket booking, QR check-in, and analytics",
      contact: {
        name: "EventX Studio",
        email: "support@eventxstudio.com",
      },
      license: {
        name: "MIT",
        url: "https://opensource.org/licenses/MIT",
      },
    },
    servers: [
      {
        url:
          config.env === "production"
            ? "https://your-api-domain.com/api/v1"
            : `http://localhost:${config.port}/api/v1`,
        description:
          config.env === "production"
            ? "Production server"
            : "Development server",
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "JWT access token for authentication",
        },
      },
      schemas: {
        Error: {
          type: "object",
          properties: {
            error: {
              type: "string",
              description: "Error message",
            },
            details: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  field: { type: "string" },
                  message: { type: "string" },
                },
              },
              description: "Validation error details",
            },
          },
        },
        User: {
          type: "object",
          properties: {
            _id: { type: "string", format: "objectid" },
            name: { type: "string" },
            email: { type: "string", format: "email" },
            role: { type: "string", enum: ["USER", "ADMIN"] },
            age: { type: "number", minimum: 13, maximum: 120 },
            gender: { type: "string", enum: ["male", "female", "other"] },
            interests: { type: "array", items: { type: "string" } },
            location: { type: "string" },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        Event: {
          type: "object",
          properties: {
            _id: { type: "string", format: "objectid" },
            title: { type: "string" },
            description: { type: "string" },
            startAt: { type: "string", format: "date-time" },
            endAt: { type: "string", format: "date-time" },
            venue: {
              type: "object",
              properties: {
                name: { type: "string" },
                address: { type: "string" },
              },
            },
            price: { type: "number", minimum: 0 },
            capacity: { type: "number", minimum: 1 },
            seating: {
              type: "object",
              properties: {
                type: { type: "string", enum: ["linear", "grid"] },
                total: { type: "number" },
                grid: {
                  type: "object",
                  properties: {
                    rows: { type: "number" },
                    cols: { type: "number" },
                    labels: { type: "array" },
                  },
                },
              },
            },
            status: { type: "string", enum: ["upcoming", "active", "closed"] },
            tags: { type: "array", items: { type: "string" } },
            bannerUrl: { type: "string", format: "uri" },
            createdBy: { type: "string", format: "objectid" },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        Ticket: {
          type: "object",
          properties: {
            _id: { type: "string", format: "objectid" },
            eventId: { type: "string", format: "objectid" },
            userId: { type: "string", format: "objectid" },
            seatNo: { type: "string" },
            pricePaid: { type: "number" },
            status: {
              type: "string",
              enum: ["booked", "cancelled", "checked_in"],
            },
            qr: {
              type: "object",
              properties: {
                payload: { type: "string" },
                pngDataUrl: { type: "string" },
              },
            },
            issuedAt: { type: "string", format: "date-time" },
            checkInAt: { type: "string", format: "date-time" },
          },
        },
        Notification: {
          type: "object",
          properties: {
            _id: { type: "string", format: "objectid" },
            userId: { type: "string", format: "objectid" },
            type: {
              type: "string",
              enum: [
                "EVENT_REMINDER",
                "TICKET_CONFIRMED",
                "TICKET_CANCELLED",
                "EVENT_UPDATED",
                "CHECK_IN_REMINDER",
              ],
            },
            title: { type: "string" },
            message: { type: "string" },
            scheduledAt: { type: "string", format: "date-time" },
            sentAt: { type: "string", format: "date-time" },
            readAt: { type: "string", format: "date-time" },
            meta: { type: "object" },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        Pagination: {
          type: "object",
          properties: {
            page: { type: "number" },
            limit: { type: "number" },
            total: { type: "number" },
            pages: { type: "number" },
            hasNext: { type: "boolean" },
            hasPrev: { type: "boolean" },
          },
        },
      },
    },
    security: [
      {
        bearerAuth: [],
      },
    ],
  },
  apis: ["./src/modules/*/routes.ts", "./src/app.ts"], // Path to files containing OpenAPI definitions
};

export const swaggerSpec = swaggerJsdoc(options);

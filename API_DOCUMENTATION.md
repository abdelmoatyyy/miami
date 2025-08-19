# EventX Studio Backend API Documentation

## Overview

EventX Studio Backend is a comprehensive REST API for event management with ticket booking, QR check-in, and admin analytics. Built with Node.js, TypeScript, Express, and MongoDB.

## Features Implemented

- ✅ JWT Authentication & Role-based Authorization
- ✅ Event CRUD with Advanced Filtering & Seating Management
- ✅ Atomic Ticket Booking with MongoDB Transactions
- ✅ QR Code Generation & Verification for Check-in
- ✅ Real-time Analytics & Attendee Demographics
- ✅ CSV Export for Reports
- ✅ Comprehensive Input Validation & Error Handling

## Base URL

```
http://localhost:3000/api/v1
```

## Authentication

All protected endpoints require a Bearer token in the Authorization header:

```
Authorization: Bearer <your_jwt_token>
```

## API Endpoints

### Authentication (`/auth`)

| Method | Endpoint         | Access | Description          |
| ------ | ---------------- | ------ | -------------------- |
| POST   | `/auth/register` | Public | Register new user    |
| POST   | `/auth/login`    | Public | User login           |
| POST   | `/auth/refresh`  | Public | Refresh access token |
| POST   | `/auth/logout`   | Public | User logout          |
| GET    | `/auth/me`       | User   | Get user profile     |

### Users (`/users`)

| Method | Endpoint    | Access | Description         |
| ------ | ----------- | ------ | ------------------- |
| PATCH  | `/users/me` | User   | Update user profile |

### Events (`/events`)

| Method | Endpoint                  | Access | Description                             |
| ------ | ------------------------- | ------ | --------------------------------------- |
| GET    | `/events`                 | Public | List events with filtering & pagination |
| GET    | `/events/:id`             | Public | Get single event                        |
| GET    | `/events/:id/seats`       | Public | Get seat availability                   |
| POST   | `/events/:id/book`        | User   | Book tickets for event                  |
| POST   | `/events`                 | Admin  | Create new event                        |
| PATCH  | `/events/:id`             | Admin  | Update event                            |
| DELETE | `/events/:id`             | Admin  | Delete event                            |
| GET    | `/events/admin/my-events` | Admin  | Get admin's events                      |

### Tickets (`/tickets`)

| Method | Endpoint              | Access     | Description            |
| ------ | --------------------- | ---------- | ---------------------- |
| GET    | `/tickets/my`         | User       | Get user's tickets     |
| GET    | `/tickets/:id`        | User/Admin | Get ticket details     |
| POST   | `/tickets/:id/cancel` | User       | Cancel ticket          |
| GET    | `/tickets/:id/qr`     | User       | Get QR code for ticket |

### Check-in (`/checkin`)

| Method | Endpoint                           | Access | Description                |
| ------ | ---------------------------------- | ------ | -------------------------- |
| POST   | `/checkin/scan`                    | Admin  | Scan QR code for check-in  |
| GET    | `/checkin`                         | Admin  | List all check-ins         |
| GET    | `/checkin/events/:eventId/summary` | Admin  | Get event check-in summary |

### Analytics (`/analytics`)

| Method | Endpoint                       | Access | Description                |
| ------ | ------------------------------ | ------ | -------------------------- |
| GET    | `/analytics/overview`          | Admin  | Dashboard overview metrics |
| GET    | `/analytics/attendees`         | Admin  | Attendee demographics      |
| GET    | `/analytics/events/popularity` | Admin  | Event popularity stats     |

### Reports (`/reports`)

| Method | Endpoint             | Access | Description             |
| ------ | -------------------- | ------ | ----------------------- |
| GET    | `/reports/tickets`   | Admin  | Export tickets to CSV   |
| GET    | `/reports/attendees` | Admin  | Export attendees to CSV |
| GET    | `/reports/events`    | Admin  | Export events to CSV    |

## Request/Response Examples

### User Registration

```http
POST /api/v1/auth/register
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "password123"
}
```

### Create Event

```http
POST /api/v1/events
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "title": "Tech Conference 2025",
  "description": "Annual technology conference",
  "startAt": "2025-09-15T09:00:00Z",
  "endAt": "2025-09-15T17:00:00Z",
  "venue": {
    "name": "Convention Center",
    "address": "123 Main St, City"
  },
  "price": 99.99,
  "capacity": 100,
  "seating": {
    "type": "grid",
    "total": 100,
    "grid": {
      "rows": 10,
      "cols": 10
    }
  },
  "tags": ["technology", "conference"]
}
```

### Book Tickets

```http
POST /api/v1/events/64f5a8b2c1234567890abcde/book
Authorization: Bearer <user_token>
Content-Type: application/json

{
  "seats": ["A-1", "A-2"]
}
```

### QR Check-in

```http
POST /api/v1/checkin/scan
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "qrPayload": "eyJ0aWQiOiI2NGY1YThiMmMxMjM0NTY3ODkwYWJjZGUiLCJlaWQiOiI2NGY1YThiMmMxMjM0NTY3ODkwYWJjZGYiLCJ0cyI6MTcwMzI1NjAwMDAwMH0.signature"
}
```

## Query Parameters

### Events Filtering

```
GET /api/v1/events?search=tech&status=upcoming&tags=conference&page=1&limit=10&sort=-startAt
```

### Analytics Date Ranges

```
GET /api/v1/analytics/overview?range=30d
GET /api/v1/analytics/overview?range=custom&from=2025-01-01T00:00:00Z&to=2025-01-31T23:59:59Z
```

### CSV Export Filtering

```
GET /api/v1/reports/tickets?eventId=64f5a8b2c1234567890abcde&status=booked&from=2025-01-01T00:00:00Z
```

## Error Responses

All endpoints return consistent error responses:

```json
{
  "error": "Error message",
  "details": [
    {
      "field": "email",
      "message": "Invalid email format"
    }
  ]
}
```

## Status Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request / Validation Error
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `500` - Internal Server Error

## Business Rules

### Booking

- Maximum 6 seats per booking
- No duplicate seat bookings (atomic transactions)
- Cannot book past events
- Cannot book closed events

### Cancellation

- Only booked tickets can be cancelled
- Cannot cancel within 2 hours of event start

### Check-in

- Check-in opens 2 hours before event
- QR codes are signed and verified
- Idempotent check-in (safe to scan twice)
- Admin-only access

### Seating

- Linear: Sequential numbering (1, 2, 3...)
- Grid: Row-column format (A-1, A-2, B-1...)
- Custom labels supported for grid seating

## Security Features

- JWT tokens with access/refresh pattern
- HMAC-SHA256 signed QR codes
- Rate limiting (100 req/15min, 10 req/15min for auth)
- Input validation with Zod
- CORS protection
- Helmet security headers
- Bcrypt password hashing (12 rounds)

## Database Design

- MongoDB with Mongoose ODM
- Compound indexes for performance
- Atomic transactions for booking
- Text indexes for search
- Proper references and population

## Development Features

- TypeScript for type safety
- ESLint + Prettier for code quality
- Comprehensive error handling
- Structured logging with Pino
- Environment-based configuration
- Graceful shutdown handling

## Deployment Ready

- Production-ready error handling
- Environment variable validation
- Health check endpoint (`/health`)
- Docker-friendly configuration
- Proper logging and monitoring hooks

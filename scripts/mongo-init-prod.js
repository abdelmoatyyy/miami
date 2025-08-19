// MongoDB initialization script for production
print('🚀 Initializing EventX Studio Database for Production...');

// Switch to the eventx_studio database
db = db.getSiblingDB('eventx_studio');

// Create application user with limited privileges
db.createUser({
  user: 'eventx_app',
  pwd: process.env.MONGO_APP_PASSWORD || 'change-this-password',
  roles: [
    { role: 'readWrite', db: 'eventx_studio' }
  ]
});

// Create collections with strict validation for production
db.createCollection('users', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['name', 'email', 'passwordHash', 'role', 'createdAt'],
      properties: {
        name: { bsonType: 'string', minLength: 2, maxLength: 100 },
        email: { 
          bsonType: 'string', 
          pattern: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$',
          maxLength: 254
        },
        passwordHash: { bsonType: 'string', minLength: 60, maxLength: 60 },
        role: { enum: ['USER', 'ADMIN'] },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' }
      }
    }
  }
});

db.createCollection('events', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['title', 'startAt', 'venue', 'price', 'capacity', 'seating', 'status', 'createdBy', 'createdAt'],
      properties: {
        title: { bsonType: 'string', minLength: 3, maxLength: 200 },
        description: { bsonType: 'string', maxLength: 2000 },
        startAt: { bsonType: 'date' },
        endAt: { bsonType: 'date' },
        venue: {
          bsonType: 'object',
          required: ['name', 'address'],
          properties: {
            name: { bsonType: 'string', minLength: 2, maxLength: 100 },
            address: { bsonType: 'string', minLength: 5, maxLength: 300 }
          }
        },
        price: { bsonType: 'number', minimum: 0, maximum: 100000 },
        capacity: { bsonType: 'number', minimum: 1, maximum: 100000 },
        seating: { bsonType: 'object' },
        status: { enum: ['draft', 'upcoming', 'ongoing', 'completed', 'cancelled'] },
        createdBy: { bsonType: 'objectId' },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' }
      }
    }
  }
});

db.createCollection('tickets', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['eventId', 'userId', 'seatNo', 'pricePaid', 'status', 'qr', 'issuedAt'],
      properties: {
        eventId: { bsonType: 'objectId' },
        userId: { bsonType: 'objectId' },
        seatNo: { bsonType: 'string', minLength: 1, maxLength: 10 },
        pricePaid: { bsonType: 'number', minimum: 0, maximum: 100000 },
        status: { enum: ['booked', 'checked_in', 'cancelled', 'refunded'] },
        qr: {
          bsonType: 'object',
          required: ['payload', 'signature'],
          properties: {
            payload: { bsonType: 'string' },
            signature: { bsonType: 'string' }
          }
        },
        issuedAt: { bsonType: 'date' },
        checkedInAt: { bsonType: 'date' }
      }
    }
  }
});

db.createCollection('notifications', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['userId', 'title', 'message', 'type', 'status', 'createdAt'],
      properties: {
        userId: { bsonType: 'objectId' },
        title: { bsonType: 'string', minLength: 1, maxLength: 100 },
        message: { bsonType: 'string', minLength: 1, maxLength: 500 },
        type: { enum: ['event_reminder', 'ticket_issued', 'event_cancelled', 'system'] },
        status: { enum: ['pending', 'sent', 'failed'] },
        createdAt: { bsonType: 'date' },
        sentAt: { bsonType: 'date' }
      }
    }
  }
});

// Create comprehensive indexes for production performance
print('📊 Creating production database indexes...');

// Users indexes
db.users.createIndex({ email: 1 }, { unique: true });
db.users.createIndex({ role: 1 });
db.users.createIndex({ createdAt: -1 });

// Events indexes
db.events.createIndex({ status: 1 });
db.events.createIndex({ startAt: 1 });
db.events.createIndex({ createdBy: 1 });
db.events.createIndex({ title: 'text', description: 'text' });
db.events.createIndex({ createdAt: -1 });
db.events.createIndex({ status: 1, startAt: 1 });

// Tickets indexes
db.tickets.createIndex({ eventId: 1, seatNo: 1 }, { unique: true });
db.tickets.createIndex({ userId: 1 });
db.tickets.createIndex({ status: 1 });
db.tickets.createIndex({ 'qr.payload': 1 }, { unique: true });
db.tickets.createIndex({ issuedAt: -1 });
db.tickets.createIndex({ eventId: 1, status: 1 });

// Notifications indexes
db.notifications.createIndex({ userId: 1, status: 1 });
db.notifications.createIndex({ createdAt: -1 });
db.notifications.createIndex({ type: 1 });

// Set up TTL index for old notifications (delete after 90 days)
db.notifications.createIndex({ createdAt: 1 }, { expireAfterSeconds: 7776000 });

print('✅ EventX Studio Production Database initialized successfully!');
print('📝 Collections created with strict validation');
print('📊 Comprehensive indexes created for optimal performance');
print('🔒 Production security measures applied');
print('👤 Application user created with limited privileges');
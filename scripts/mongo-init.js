// MongoDB initialization script for development
print('🚀 Initializing EventX Studio Database for Development...');

// Switch to the eventx_studio database
db = db.getSiblingDB('eventx_studio');

// Create collections with validation
db.createCollection('users', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['name', 'email', 'passwordHash', 'role'],
      properties: {
        name: { bsonType: 'string' },
        email: { bsonType: 'string', pattern: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$' },
        passwordHash: { bsonType: 'string' },
        role: { enum: ['USER', 'ADMIN'] }
      }
    }
  }
});

db.createCollection('events', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['title', 'startAt', 'venue', 'price', 'capacity', 'seating', 'status', 'createdBy'],
      properties: {
        title: { bsonType: 'string' },
        startAt: { bsonType: 'date' },
        venue: { bsonType: 'object' },
        price: { bsonType: 'number', minimum: 0 },
        capacity: { bsonType: 'number', minimum: 1 },
        seating: { bsonType: 'object' },
        status: { enum: ['draft', 'upcoming', 'ongoing', 'completed', 'cancelled'] },
        createdBy: { bsonType: 'objectId' }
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
        seatNo: { bsonType: 'string' },
        pricePaid: { bsonType: 'number', minimum: 0 },
        status: { enum: ['booked', 'checked_in', 'cancelled', 'refunded'] },
        qr: { bsonType: 'object' },
        issuedAt: { bsonType: 'date' }
      }
    }
  }
});

// Create indexes for performance
print('📊 Creating database indexes...');

// Users indexes
db.users.createIndex({ email: 1 }, { unique: true });
db.users.createIndex({ role: 1 });

// Events indexes
db.events.createIndex({ status: 1 });
db.events.createIndex({ startAt: 1 });
db.events.createIndex({ createdBy: 1 });
db.events.createIndex({ title: 'text', description: 'text' });

// Tickets indexes
db.tickets.createIndex({ eventId: 1, seatNo: 1 }, { unique: true });
db.tickets.createIndex({ userId: 1 });
db.tickets.createIndex({ status: 1 });
db.tickets.createIndex({ 'qr.payload': 1 }, { unique: true });

print('✅ EventX Studio Database initialized successfully!');
print('📝 Collections created: users, events, tickets');
print('📊 Indexes created for optimal performance');
print('🔒 Validation rules applied for data integrity');
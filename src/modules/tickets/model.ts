import mongoose, { Document, Schema } from "mongoose";

export type TicketStatus = "booked" | "cancelled" | "checked_in";

export interface ITicket extends Document {
  eventId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  seatNo: string;
  pricePaid: number;
  status: TicketStatus;
  qr: {
    payload: string;
    pngDataUrl?: string;
  };
  issuedAt: Date;
  checkInAt?: Date;
}

const ticketSchema = new Schema<ITicket>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    seatNo: {
      type: String,
      required: true,
    },
    pricePaid: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ["booked", "cancelled", "checked_in"],
      default: "booked",
      index: true,
    },
    qr: {
      payload: {
        type: String,
        required: true,
      },
      pngDataUrl: String,
    },
    issuedAt: {
      type: Date,
      default: Date.now,
    },
    checkInAt: Date,
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Compound unique index to prevent duplicate seat bookings
ticketSchema.index({ eventId: 1, seatNo: 1 }, { unique: true });

export const Ticket = mongoose.model<ITicket>("Ticket", ticketSchema);

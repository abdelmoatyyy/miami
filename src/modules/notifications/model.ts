import mongoose, { Document, Schema } from "mongoose";

export type NotificationType =
  | "EVENT_REMINDER"
  | "TICKET_CONFIRMED"
  | "TICKET_CANCELLED"
  | "EVENT_UPDATED"
  | "CHECK_IN_REMINDER";

export interface INotification extends Document {
  userId: mongoose.Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  scheduledAt?: Date;
  sentAt?: Date;
  readAt?: Date;
  meta?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        "EVENT_REMINDER",
        "TICKET_CONFIRMED",
        "TICKET_CANCELLED",
        "EVENT_UPDATED",
        "CHECK_IN_REMINDER",
      ],
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    scheduledAt: {
      type: Date,
      index: true,
    },
    sentAt: {
      type: Date,
      index: true,
    },
    readAt: Date,
    meta: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Indexes
notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, readAt: 1 });
notificationSchema.index({ scheduledAt: 1, sentAt: 1 }); // For job processing
notificationSchema.index({ type: 1, sentAt: 1 });

export const Notification = mongoose.model<INotification>(
  "Notification",
  notificationSchema
);

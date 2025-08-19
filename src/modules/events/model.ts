import mongoose, { Document, Schema } from "mongoose";

export type EventStatus = "upcoming" | "active" | "closed";
export type SeatingType = "linear" | "grid";

export interface IVenue {
  name: string;
  address?: string;
}

export interface ISeating {
  type: SeatingType;
  total: number;
  grid?: {
    rows: number;
    cols: number;
    labels?: string[][];
  };
}

export interface IEvent extends Document {
  title: string;
  description?: string;
  startAt: Date;
  endAt?: Date;
  venue: IVenue;
  price: number;
  capacity: number;
  seating: ISeating;
  status: EventStatus;
  tags?: string[];
  bannerUrl?: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const venueSchema = new Schema<IVenue>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    address: {
      type: String,
      trim: true,
      maxlength: 200,
    },
  },
  { _id: false }
);

const seatingSchema = new Schema<ISeating>(
  {
    type: {
      type: String,
      enum: ["linear", "grid"],
      required: true,
    },
    total: {
      type: Number,
      required: true,
      min: 1,
    },
    grid: {
      rows: {
        type: Number,
        min: 1,
      },
      cols: {
        type: Number,
        min: 1,
      },
      labels: [[String]],
    },
  },
  { _id: false }
);

const eventSchema = new Schema<IEvent>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 120,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    startAt: {
      type: Date,
      required: true,
      index: true,
    },
    endAt: {
      type: Date,
      validate: {
        validator: function (this: IEvent, value: Date) {
          return !value || value > this.startAt;
        },
        message: "End date must be after start date",
      },
    },
    venue: {
      type: venueSchema,
      required: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    capacity: {
      type: Number,
      required: true,
      min: 1,
    },
    seating: {
      type: seatingSchema,
      required: true,
      validate: {
        validator: function (this: IEvent, value: ISeating) {
          if (value.type === "grid" && value.grid) {
            return value.grid.rows * value.grid.cols === value.total;
          }
          return value.total === this.capacity;
        },
        message: "Seating total must match capacity and grid dimensions",
      },
    },
    status: {
      type: String,
      enum: ["upcoming", "active", "closed"],
      default: "upcoming",
      index: true,
    },
    tags: [
      {
        type: String,
        trim: true,
        maxlength: 50,
      },
    ],
    bannerUrl: {
      type: String,
      trim: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Indexes
eventSchema.index({ title: "text", description: "text" });
eventSchema.index({ startAt: 1, status: 1 });
eventSchema.index({ tags: 1 });

// Virtual for computed status based on dates
eventSchema.virtual("computedStatus").get(function () {
  const now = new Date();
  if (this.status === "closed") return "closed";
  if (now < this.startAt) return "upcoming";
  if (!this.endAt || now <= this.endAt) return "active";
  return "closed";
});

// Pre-save middleware to update status based on dates
eventSchema.pre("save", function () {
  if (this.status !== "closed") {
    const now = new Date();
    if (now < this.startAt) {
      this.status = "upcoming";
    } else if (!this.endAt || now <= this.endAt) {
      this.status = "active";
    } else {
      this.status = "closed";
    }
  }
});

export const Event = mongoose.model<IEvent>("Event", eventSchema);

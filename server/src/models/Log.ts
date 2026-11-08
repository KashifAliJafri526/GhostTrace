
import mongoose, { Schema, Document } from "mongoose";

export type LogLevel = "INFO" | "WARN" | "ERROR" | "DEBUG";

export interface ILog extends Document {
  projectId: mongoose.Types.ObjectId;
  level: LogLevel;
  message: string;
  service: string;
  environment: string;
  stackTrace?: string;
  metadata?: Record<string, unknown>;
  timestamp: Date;
  createdAt: Date;
  updatedAt: Date;
}

const logSchema = new Schema<ILog>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },
    level: {
      type: String,
      enum: ["INFO", "WARN", "ERROR", "DEBUG"],
      required: true,
      index: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 10000,
    },
    service: {
      type: String,
      required: true,
      trim: true,
      default: "unknown",
    },
    environment: {
      type: String,
      default: "development",
    },
    stackTrace: {
      type: String,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

logSchema.index({ projectId: 1, level: 1, timestamp: -1 });
logSchema.index({ projectId: 1, service: 1, timestamp: -1 });

const Log = mongoose.model<ILog>("Log", logSchema);

export default Log;

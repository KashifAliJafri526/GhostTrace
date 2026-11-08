
import mongoose, { Schema, Document } from "mongoose";

export type ErrorStatus = "OPEN" | "RESOLVED" | "IGNORED";

export interface IErrorGroup extends Document {
  projectId: mongoose.Types.ObjectId;
  fingerprint: string;
  message: string;
  service: string;
  environment: string;
  count: number;
  status: ErrorStatus;
  firstSeen: Date;
  lastSeen: Date;
  lastLogId: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const errorGroupSchema = new Schema<IErrorGroup>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },
    fingerprint: {
      type: String,
      required: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    service: {
      type: String,
      required: true,
    },
    environment: {
      type: String,
      default: "development",
    },
    count: {
      type: Number,
      default: 1,
      min: 1,
    },
    status: {
      type: String,
      enum: ["OPEN", "RESOLVED", "IGNORED"],
      default: "OPEN",
    },
    firstSeen: {
      type: Date,
      required: true,
    },
    lastSeen: {
      type: Date,
      required: true,
    },
    lastLogId: {
      type: Schema.Types.ObjectId,
      ref: "Log",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// The same fingerprint can exist in different projects.
errorGroupSchema.index(
  { projectId: 1, fingerprint: 1 },
  { unique: true }
);

errorGroupSchema.index({ projectId: 1, lastSeen: -1 });
errorGroupSchema.index({ projectId: 1, status: 1, lastSeen: -1 });

const ErrorGroup = mongoose.model<IErrorGroup>(
  "ErrorGroup",
  errorGroupSchema
);

export default ErrorGroup;


import mongoose, { Schema, Document } from "mongoose";

export interface IProject extends Document {
  name: string;
  description?: string;
  owner?: mongoose.Types.ObjectId;
  apiKeyHash: string;
  apiKeyPrefix: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const projectSchema = new Schema<IProject>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    owner: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
      index: true,
    },
    apiKeyHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
    apiKeyPrefix: {
      type: String,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

projectSchema.index({ isActive: 1, createdAt: -1 });

const Project = mongoose.model<IProject>("Project", projectSchema);

export default Project;

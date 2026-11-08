
import mongoose, { Schema } from "mongoose";

export interface IAIAnalysis {
  errorGroup: mongoose.Types.ObjectId;
  analysis: string;
  model: string;
  generatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const aiAnalysisSchema = new Schema<IAIAnalysis>(
  {
    errorGroup: {
      type: Schema.Types.ObjectId,
      ref: "ErrorGroup",
      required: true,
      unique: true,
    },
    analysis: {
      type: String,
      required: true,
    },
    model: {
      type: String,
      default: "gemini-3.8-flash",
    },
    generatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

const AIAnalysis = mongoose.model<IAIAnalysis>(
  "AIAnalysis",
  aiAnalysisSchema
);

export default AIAnalysis;

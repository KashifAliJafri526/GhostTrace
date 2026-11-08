
import { Router } from "express";
import { z } from "zod";

import { analyzeError } from "../services/gemini.service.js";
import AIAnalysis from "../models/AIAnalysis.js";
import ErrorGroup from "../models/ErrorGroup.js";
import Project from "../models/Project.js";
import authMiddleware from "../middleware/auth.js";

const router = Router();

// All AI endpoints require authentication.
router.use(authMiddleware);

const analyzeSchema = z.object({
  errorGroupId: z.string().regex(/^[0-9a-fA-F]{24}$/),
});

// Generate and save AI analysis.
router.post("/analyze", async (req, res) => {
  try {
    const validation = analyzeSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid error group ID.",
      });
    }

    const { errorGroupId } = validation.data;

    // Find the requested error group.
    const errorGroup = await ErrorGroup.findById(errorGroupId);

    if (!errorGroup) {
      return res.status(404).json({
        success: false,
        message: "Error group not found.",
      });
    }

    // Verify that its project belongs to the logged-in user.
    const ownedProject = await Project.findOne({
      _id: errorGroup.projectId,
      owner: req.userId,
    }).select("_id");

    if (!ownedProject) {
      return res.status(404).json({
        success: false,
        message: "Error group not found.",
      });
    }

    // Analyze the actual stored error message.
    const analysis = await analyzeError(errorGroup.message);

    // Save or update the analysis.
    const savedAnalysis = await AIAnalysis.findOneAndUpdate(
      { errorGroup: errorGroup._id },
      {
        $set: {
          analysis,
          model: "gemini-3.8-flash",
          generatedAt: new Date(),
        },
      },
      {
        returnDocument: "after",
        upsert: true,
        runValidators: true,
      }
    );

    if (!savedAnalysis) {
      throw new Error("Failed to save AI analysis.");
    }

    return res.status(200).json({
      success: true,
      message: "AI analysis generated and saved successfully.",
      analysis: savedAnalysis.analysis,
      generatedAt: savedAnalysis.generatedAt,
    });
  } catch (error) {
    console.error("AI analysis failed:", error);

    return res.status(500).json({
      success: false,
      message: "AI analysis failed. Please try again.",
    });
  }
});

// Retrieve previously saved AI analysis.
router.get("/:errorGroupId", async (req, res) => {
  try {
    const { errorGroupId } = req.params;

    if (!/^[0-9a-fA-F]{24}$/.test(errorGroupId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid error group ID.",
      });
    }

    // Confirm that the error group exists.
    const errorGroup = await ErrorGroup.findById(errorGroupId);

    if (!errorGroup) {
      return res.status(404).json({
        success: false,
        message: "Error group not found.",
      });
    }

    // Verify project ownership.
    const ownedProject = await Project.findOne({
      _id: errorGroup.projectId,
      owner: req.userId,
    }).select("_id");

    if (!ownedProject) {
      return res.status(404).json({
        success: false,
        message: "Error group not found.",
      });
    }

    const savedAnalysis = await AIAnalysis.findOne({
      errorGroup: errorGroup._id,
    });

    if (!savedAnalysis) {
      return res.status(404).json({
        success: false,
        message: "No saved AI analysis found for this error group.",
      });
    }

    return res.status(200).json({
      success: true,
      analysis: savedAnalysis.analysis,
      generatedAt: savedAnalysis.generatedAt,
      model: savedAnalysis.model,
    });
  } catch (error) {
    console.error("Failed to retrieve AI analysis:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve AI analysis.",
    });
  }
});

export default router;


import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";

import Project from "../models/Project.js";
import { generateApiKey } from "../utils/apiKey.js";
import authMiddleware from "../middleware/auth.js";

const router = Router();

// All project management routes require login.
router.use(authMiddleware);

const createProjectSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional().default(""),
});

// Create a project and generate its API key.
router.post("/", async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const validation = createProjectSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid project name and description.",
      });
    }

    const { name, description } = validation.data;

    const { apiKey, apiKeyHash, apiKeyPrefix } = generateApiKey();

    const project = await Project.create({
      name,
      description,
      owner: new mongoose.Types.ObjectId(req.userId),
      apiKeyHash,
      apiKeyPrefix,
    });

    return res.status(201).json({
      success: true,
      message: "Project created successfully.",
      project: {
        id: project._id,
        name: project.name,
        description: project.description,
        apiKey,
        apiKeyPrefix: project.apiKeyPrefix,
        isActive: project.isActive,
        createdAt: project.createdAt,
      },
    });
  } catch (error) {
    console.error("Project creation failed:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create project.",
    });
  }
});

// Retrieve only projects belonging to the logged-in user.
router.get("/", async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const projects = await Project.find({
      owner: new mongoose.Types.ObjectId(req.userId),
    })
      .sort({ createdAt: -1 })
      .select("-apiKeyHash");

    return res.status(200).json({
      success: true,
      count: projects.length,
      projects,
    });
  } catch (error) {
    console.error("Failed to retrieve projects:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve projects.",
    });
  }
});

export default router;

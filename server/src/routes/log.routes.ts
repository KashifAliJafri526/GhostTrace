
import { Router } from "express";
import { createHash } from "node:crypto";
import mongoose from "mongoose";
import { z } from "zod";

import Log from "../models/Log.js";
import ErrorGroup from "../models/ErrorGroup.js";
import Project from "../models/Project.js";
import { getIO } from "../config/socket.js";
import { authenticateProject } from "../middleware/projectAuth.js";
import authMiddleware from "../middleware/auth.js";

const router = Router();

// Validate incoming logs
const logSchema = z.object({
  level: z.enum(["INFO", "WARN", "ERROR", "DEBUG"]),
  message: z.string().trim().min(1).max(10000),
  service: z.string().trim().min(1).max(100).default("unknown"),
  environment: z.string().trim().default("development"),
  stackTrace: z.string().max(50000).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  timestamp: z.coerce.date().optional(),
});

// Generate a unique fingerprint for identical errors
const generateFingerprint = (
  message: string,
  service: string,
  environment: string
): string => {
  const errorIdentity = [
    message.trim().toLowerCase(),
    service.trim().toLowerCase(),
    environment.trim().toLowerCase(),
  ].join("|");

  return createHash("sha256")
    .update(errorIdentity)
    .digest("hex");
};

// POST: Create a new log (requires project API key)
// External applications authenticate using their project API key.
router.post("/", authenticateProject, async (req, res) => {
  try {
    const validation = logSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid log data",
        errors: validation.error.issues,
      });
    }

    const project = res.locals.project;

    const log = await Log.create({
      ...validation.data,
      projectId: project._id,
    });

    let errorGroup = null;

    // Group recurring ERROR logs within the same project.
    if (log.level === "ERROR") {
      const fingerprint = generateFingerprint(
        log.message,
        log.service,
        log.environment
      );

      errorGroup = await ErrorGroup.findOneAndUpdate(
        {
          projectId: project._id,
          fingerprint,
        },
        {
          $set: {
            lastSeen: log.timestamp,
            lastLogId: log._id,
          },
          $setOnInsert: {
            projectId: project._id,
            fingerprint,
            message: log.message,
            service: log.service,
            environment: log.environment,
            firstSeen: log.timestamp,
            status: "OPEN",
          },
          $inc: {
            count: 1,
          },
        },
        {
          returnDocument: "after",
          upsert: true,
          setDefaultsOnInsert: false,
        }
      );
    }

    // Send real-time updates only to the project owner's private room.
    const ownerId = project.owner.toString();
    const userRoom = `user:${ownerId}`;

    if (errorGroup) {
      getIO().to(userRoom).emit("error-group-updated", errorGroup);
    }

    getIO().to(userRoom).emit("new-log", log);

    return res.status(201).json({
      success: true,
      message: "Log created successfully",
      log,
      errorGroup,
    });
  } catch (error) {
    console.error("Create log error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create log",
    });
  }
});

// GET: Retrieve only logs belonging to the authenticated user.
router.get("/", authMiddleware, async (req, res) => {
  try {
    const querySchema = z.object({
      level: z.enum(["INFO", "WARN", "ERROR", "DEBUG"]).optional(),
      service: z.string().trim().min(1).optional(),
      projectId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    });

    const validation = querySchema.safeParse(req.query);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid query parameters",
        errors: validation.error.issues,
      });
    }

    const { level, service, projectId, page, limit } = validation.data;

    const filter: Record<string, unknown> = {};

    if (level) filter.level = level;
    if (service) filter.service = service;

    // Verify requested project belongs to this user.
    if (projectId) {
      const ownedProject = await Project.findOne({
        _id: new mongoose.Types.ObjectId(projectId),
        owner: req.userId,
      }).select("_id");

      if (!ownedProject) {
        return res.status(404).json({
          success: false,
          message: "Project not found.",
        });
      }

      filter.projectId = ownedProject._id;
    } else {
      // Without a projectId, retrieve logs from all owned projects only.
      const ownedProjectIds = await Project.find({
        owner: req.userId,
      }).distinct("_id");

      filter.projectId = { $in: ownedProjectIds };
    }

    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      Log.find(filter)
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      Log.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      count: logs.length,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      logs,
    });
  } catch (error) {
    console.error("Fetch logs error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch logs",
    });
  }
});

export default router;

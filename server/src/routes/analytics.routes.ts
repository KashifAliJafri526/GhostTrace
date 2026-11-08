
import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";

import Log from "../models/Log.js";
import Project from "../models/Project.js";
import authMiddleware from "../middleware/auth.js";

const router = Router();

router.use(authMiddleware);

const analyticsQuerySchema = z.object({
  projectId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  range: z.enum(["24h", "7d", "30d"]).default("7d"),
});

router.get("/", async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const validation = analyticsQuerySchema.safeParse(req.query);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid analytics query parameters.",
        errors: validation.error.issues,
      });
    }

    const { projectId, range } = validation.data;

    // Verify that this project belongs to the authenticated user.
    const project = await Project.findOne({
      _id: new mongoose.Types.ObjectId(projectId),
      owner: req.userId,
    }).select("_id name");

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    // Determine the analytics time window.
    const now = new Date();

    const rangeInHours = {
      "24h": 24,
      "7d": 24 * 7,
      "30d": 24 * 30,
    };

    const startDate = new Date(
      now.getTime() - rangeInHours[range] * 60 * 60 * 1000
    );

    const intervalUnit = range === "24h" ? "hour" : "day";

    // Aggregate all analytics directly from MongoDB.
    const [result] = await Log.aggregate([
      {
        $match: {
          projectId: project._id,
          timestamp: {
            $gte: startDate,
            $lte: now,
          },
        },
      },
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                errors: {
                  $sum: {
                    $cond: [{ $eq: ["$level", "ERROR"] }, 1, 0],
                  },
                },
                warnings: {
                  $sum: {
                    $cond: [{ $eq: ["$level", "WARN"] }, 1, 0],
                  },
                },
                info: {
                  $sum: {
                    $cond: [{ $eq: ["$level", "INFO"] }, 1, 0],
                  },
                },
                debug: {
                  $sum: {
                    $cond: [{ $eq: ["$level", "DEBUG"] }, 1, 0],
                  },
                },
              },
            },
          ],

          trend: [
            {
              $group: {
                _id: {
                  $dateTrunc: {
                    date: "$timestamp",
                    unit: intervalUnit,
                  },
                },
                total: { $sum: 1 },
                errors: {
                  $sum: {
                    $cond: [{ $eq: ["$level", "ERROR"] }, 1, 0],
                  },
                },
              },
            },
            { $sort: { _id: 1 } },
          ],

          topServices: [
            {
              $group: {
                _id: "$service",
                total: { $sum: 1 },
                errors: {
                  $sum: {
                    $cond: [{ $eq: ["$level", "ERROR"] }, 1, 0],
                  },
                },
              },
            },
            { $sort: { total: -1 } },
            { $limit: 5 },
          ],
        },
      },
    ]);

    const summary = result?.summary?.[0] || {
      total: 0,
      errors: 0,
      warnings: 0,
      info: 0,
      debug: 0,
    };

    const errorRate =
      summary.total > 0
        ? Number(((summary.errors / summary.total) * 100).toFixed(2))
        : 0;

    return res.status(200).json({
      success: true,
      project: {
        id: project._id,
        name: project.name,
      },
      range,
      interval: intervalUnit,
      generatedAt: now,
      summary: {
        ...summary,
        errorRate,
      },
      trend: result?.trend || [],
      topServices: result?.topServices || [],
    });
  } catch (error) {
    console.error("Analytics request failed:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to generate analytics.",
    });
  }
});

export default router;

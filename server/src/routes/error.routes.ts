
import { Router } from "express";
import { z } from "zod";
import mongoose from "mongoose";

import ErrorGroup from "../models/ErrorGroup.js";
import Project from "../models/Project.js";
import authMiddleware from "../middleware/auth.js";

const router = Router();

// All error intelligence routes require login.
router.use(authMiddleware);

// GET: Retrieve grouped errors belonging to the authenticated user.
router.get("/", async (req, res) => {
  try {
    const querySchema = z.object({
      projectId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
      status: z.enum(["OPEN", "RESOLVED", "IGNORED"]).optional(),
      service: z.string().trim().min(1).optional(),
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

    const { projectId, status, service, page, limit } = validation.data;

    let ownedProjectIds: mongoose.Types.ObjectId[];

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

      ownedProjectIds = [ownedProject._id];
    } else {
      ownedProjectIds = await Project.find({
        owner: req.userId,
      }).distinct("_id");
    }

    const filter: Record<string, unknown> = {
      projectId: { $in: ownedProjectIds },
    };

    if (status) filter.status = status;
    if (service) filter.service = service;

    const skip = (page - 1) * limit;

    const [errors, total] = await Promise.all([
      ErrorGroup.find(filter)
        .sort({ lastSeen: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      ErrorGroup.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      count: errors.length,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      errors,
    });
  } catch (error) {
    console.error("Fetch error groups failed:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch error groups",
    });
  }
});

// GET: Retrieve one error group belonging to the authenticated user.
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid error group ID",
      });
    }

    const ownedProjectIds = await Project.find({
      owner: req.userId,
    }).distinct("_id");

    const errorGroup = await ErrorGroup.findOne({
      _id: id,
      projectId: { $in: ownedProjectIds },
    }).lean();

    if (!errorGroup) {
      return res.status(404).json({
        success: false,
        message: "Error group not found",
      });
    }

    return res.status(200).json({
      success: true,
      errorGroup,
    });
  } catch (error) {
    console.error("Fetch error group failed:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch error group",
    });
  }
});

// PATCH: Update status only for an error group in an owned project.
router.patch("/:id/status", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid error group ID",
      });
    }

    const statusSchema = z.object({
      status: z.enum(["OPEN", "RESOLVED", "IGNORED"]),
    });

    const validation = statusSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid status. Use OPEN, RESOLVED, or IGNORED.",
      });
    }

    const ownedProjectIds = await Project.find({
      owner: req.userId,
    }).distinct("_id");

    const errorGroup = await ErrorGroup.findOneAndUpdate(
      {
        _id: id,
        projectId: { $in: ownedProjectIds },
      },
      { $set: { status: validation.data.status } },
      {
        returnDocument: "after",
        runValidators: true,
      }
    );

    if (!errorGroup) {
      return res.status(404).json({
        success: false,
        message: "Error group not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Error group status updated successfully",
      errorGroup,
    });
  } catch (error) {
    console.error("Update error group status failed:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update error group status",
    });
  }
});

export default router;


import { Request, Response, NextFunction } from "express";
import { hashApiKey } from "../utils/apiKey.js";
import Project from "../models/Project.js";

export const authenticateProject = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const apiKey = req.header("x-api-key");

    if (!apiKey) {
      res.status(401).json({
        success: false,
        message: "API key is required. Provide it using the x-api-key header.",
      });
      return;
    }

    const apiKeyHash = hashApiKey(apiKey);

    const project = await Project.findOne({
      apiKeyHash,
      isActive: true,
    });

    if (!project) {
      res.status(401).json({
        success: false,
        message: "Invalid or inactive project API key.",
      });
      return;
    }

    // Every monitored project must belong to an account.
    if (!project.owner) {
      res.status(403).json({
        success: false,
        message: "This project is not assigned to an account.",
      });
      return;
    }

    // Make the authenticated project available to the route.
    res.locals.project = project;

    next();
  } catch (error) {
    console.error("Project authentication failed:", error);

    res.status(500).json({
      success: false,
      message: "Project authentication failed.",
    });
  }
};

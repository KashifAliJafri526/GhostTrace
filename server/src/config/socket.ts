
import { Server } from "socket.io";
import type { Server as HttpServer } from "http";
import jwt, { type JwtPayload } from "jsonwebtoken";

interface AuthTokenPayload extends JwtPayload {
  userId: string;
}

let io: Server;

export const initializeSocket = (httpServer: HttpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || "http://localhost:5173",
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  // Authenticate every Socket.IO connection using JWT.
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const secret = process.env.JWT_SECRET;

      if (!token) {
        return next(new Error("Authentication required."));
      }

      if (!secret) {
        console.error("JWT_SECRET is missing from environment variables.");
        return next(new Error("Authentication service is not configured."));
      }

      const decoded = jwt.verify(token, secret) as AuthTokenPayload;

      if (!decoded.userId) {
        return next(new Error("Invalid authentication token."));
      }

      socket.data.userId = decoded.userId;

      next();
    } catch {
      next(new Error("Invalid or expired authentication token."));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.data.userId as string;

    // Each authenticated user gets a private Socket.IO room.
    socket.join(`user:${userId}`);

    console.log(
      `Authenticated client connected: ${socket.id} | User: ${userId}`
    );

    socket.on("disconnect", () => {
      console.log(`Client disconnected: ${socket.id}`);
    });
  });

  console.log("Socket.IO initialized successfully!");

  return io;
};

export const getIO = (): Server => {
  if (!io) {
    throw new Error("Socket.IO has not been initialized");
  }

  return io;
};

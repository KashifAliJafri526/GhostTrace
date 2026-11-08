
import { useEffect, useRef, useState } from "react";
import { socket } from "../lib/socket";

export interface LiveLog {
  _id: string;
  level: "INFO" | "WARN" | "ERROR" | "DEBUG";
  message: string;
  service: string;
  environment: string;
  timestamp: string;
  stackTrace?: string;
  metadata?: Record<string, unknown>;
}

export const useSocket = (onNewLog: (log: LiveLog) => void) => {
  const [isConnected, setIsConnected] = useState(false);

  const onNewLogRef = useRef(onNewLog);

  useEffect(() => {
    onNewLogRef.current = onNewLog;
  }, [onNewLog]);

  useEffect(() => {
    const handleConnect = () => {
      console.log("Connected to GhostTrace real-time server");
      setIsConnected(true);
    };

    const handleDisconnect = () => {
      console.log("Disconnected from GhostTrace real-time server");
      setIsConnected(false);
    };

    const handleConnectError = (error: Error) => {
      console.error(
        "Socket authentication/connection failed:",
        error.message
      );
      setIsConnected(false);
    };

    const handleNewLog = (log: LiveLog) => {
      onNewLogRef.current(log);
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.on("new-log", handleNewLog);

    socket.connect();

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);
      socket.off("new-log", handleNewLog);

      socket.disconnect();
    };
  }, []);

  return { isConnected };
};

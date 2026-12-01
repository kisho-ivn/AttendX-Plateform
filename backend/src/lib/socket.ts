import type { Server as HttpServer } from "http";
import { Server } from "socket.io";
import { config } from "../config";
import { ADMIN_COOKIE, verifyAdminToken } from "../middleware/auth";

let io: Server | null = null;

function readCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

export function initSocket(server: HttpServer): Server {
  io = new Server(server, {
    cors: { origin: config.frontendUrl, credentials: true },
  });
  // Only logged-in staff may receive live updates.
  io.use((socket, next) => {
    const token = readCookie(socket.handshake.headers.cookie, ADMIN_COOKIE);
    if (token && verifyAdminToken(token)) return next();
    next(new Error("unauthorized"));
  });
  io.on("connection", (socket) => {
    socket.join("admins");
  });
  return io;
}

/** Events only carry ids; clients refetch details through the authenticated API. */
export function emitCheckinUpdated(payload: { sessionId: string; teamId: string }): void {
  io?.to("admins").emit("checkin:updated", payload);
}

"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Subscribes to the backend's Socket.IO "checkin:updated" event (admins only).
 * Calls onUpdate (debounced) whenever a team submits or attendance is overridden.
 */
export function useLiveUpdates(onUpdate: (payload: { sessionId: string; teamId: string }) => void) {
  const [connected, setConnected] = useState(false);
  const cb = useRef(onUpdate);
  useEffect(() => {
    cb.current = onUpdate;
  });

  useEffect(() => {
    let socket: import("socket.io-client").Socket | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    (async () => {
      const { io } = await import("socket.io-client");
      if (cancelled) return;
      const url = process.env.NEXT_PUBLIC_SOCKET_URL || `${window.location.protocol}//${window.location.hostname}:5000`;
      socket = io(url, { withCredentials: true, transports: ["websocket", "polling"] });
      socket.on("connect", () => setConnected(true));
      socket.on("disconnect", () => setConnected(false));
      socket.on("connect_error", () => setConnected(false));
      socket.on("checkin:updated", (payload) => {
        clearTimeout(timer);
        timer = setTimeout(() => cb.current(payload), 400);
      });
    })();

    return () => {
      cancelled = true;
      clearTimeout(timer);
      socket?.disconnect();
    };
  }, []);

  return connected;
}

export function LiveDot({ connected }: { connected: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-black/55" title={connected ? "Live updates on" : "Live updates offline – refresh manually"}>
      <span className={`h-2 w-2 rounded-full ${connected ? "animate-pulse bg-brand-500" : "bg-black/25"}`} />
      {connected ? "Live" : "Offline"}
    </span>
  );
}

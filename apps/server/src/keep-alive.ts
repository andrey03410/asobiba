/** A socket that misses one answer is dropped, so a phone that fell asleep is noticed within 30 s. */
export const KEEP_ALIVE_MS = 15_000;

interface PingSocket {
  ping(): void;
  terminate(): void;
  on(event: "pong" | "message", listener: () => void): unknown;
}

/**
 * Drops a connection whose other end is gone without closing it: a sleeping phone, a lost network.
 * The browser answers protocol pings by itself, even when the page timers are throttled.
 */
export function keepAlive(socket: PingSocket, everyMs = KEEP_ALIVE_MS): () => void {
  let alive = true;
  const seen = () => { alive = true; };
  socket.on("pong", seen);
  socket.on("message", seen);
  const timer = setInterval(() => {
    if (!alive) { clearInterval(timer); socket.terminate(); return; }
    alive = false;
    socket.ping();
  }, everyMs);
  timer.unref();
  return () => clearInterval(timer);
}

import { EventEmitter } from "node:events";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { keepAlive } from "./keep-alive";

class Socket extends EventEmitter {
  pings = 0; dead = false; answers = true;
  ping() { this.pings++; if (this.answers) this.emit("pong"); }
  terminate() { this.dead = true; }
}
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it("keeps an answering socket and drops a silent one after one missed answer", () => {
  const socket = new Socket(); keepAlive(socket, 1000);
  vi.advanceTimersByTime(10_000); expect(socket).toMatchObject({ dead: false, pings: 10 });
  socket.answers = false; vi.advanceTimersByTime(1000); expect(socket.dead).toBe(false);
  vi.advanceTimersByTime(1000); expect(socket.dead).toBe(true);
  vi.advanceTimersByTime(10_000); expect(socket.pings).toBe(11);
});
it("counts any message as a sign of life and stops on close", () => {
  const socket = new Socket(); socket.answers = false; const stop = keepAlive(socket, 1000);
  for (let i = 0; i < 5; i++) { vi.advanceTimersByTime(1000); socket.emit("message"); }
  expect(socket.dead).toBe(false); stop(); vi.advanceTimersByTime(10_000); expect(socket).toMatchObject({ dead: false, pings: 5 });
});

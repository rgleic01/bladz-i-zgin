import type { GameStore } from "./GameStore";

/*
 * The play clock: active play time in ms, saved as counters.playMs. Spaced repetition also
 * runs on it (src/words/mastery.ts), so a long session can move words along without waiting
 * for calendar days. It advances only while the page is visible and the player has pressed a
 * key or the pointer in the last IDLE_MS, so a forgotten tab doesn't age words.
 * Time is kept in memory and flushed to the save every FLUSH_MS (quietly: no re-renders),
 * and when the page is hidden or closed.
 */

/** Without input for this long, the player counts as away. */
export const IDLE_MS = 3 * 60_000;
export const FLUSH_MS = 15_000;
const TICK_MS = 1_000;

export type ClockState = {
  /** Time counted but not yet saved. */
  pending: number;
  /** Up to when time has been counted. */
  countedTo: number;
  lastInput: number;
  visible: boolean;
};

export function newClock(now: number, visible = true): ClockState {
  return { pending: 0, countedTo: now, lastInput: now, visible };
}

/** Active time between countedTo and now: visible, and only up to IDLE_MS after the last input. */
export function activeSince(clock: ClockState, now: number): number {
  if (!clock.visible) return 0;
  const until = Math.min(now, clock.lastInput + IDLE_MS);
  return Math.max(0, until - clock.countedTo);
}

/** Counts active time up to now. Mutates `clock`. */
export function tick(clock: ClockState, now: number): void {
  clock.pending += activeSince(clock, now);
  clock.countedTo = Math.max(clock.countedTo, now);
}

export function input(clock: ClockState, now: number): void {
  tick(clock, now);
  clock.lastInput = now;
}

export function setVisible(clock: ClockState, visible: boolean, now: number): void {
  tick(clock, now);
  clock.visible = visible;
  // Coming back counts as input: the player just switched to the tab.
  if (visible) clock.lastInput = now;
}

/** Takes the pending time for saving. Mutates `clock`. */
export function drain(clock: ClockState, now: number): number {
  tick(clock, now);
  const ms = clock.pending;
  clock.pending = 0;
  return ms;
}

// ---------------------------------------------------------------------------
// The running clock in the page.

let running: { store: GameStore; clock: ClockState; now: () => number } | undefined;

/** The play clock now: saved time plus time not yet flushed. Without a running clock, the saved time. */
export function playNow(store: GameStore): number {
  const saved = store.state.counters.playMs;
  if (!running || running.store !== store) return saved;
  return saved + running.clock.pending + activeSince(running.clock, running.now());
}

export function flushPlayClock(): void {
  if (!running) return;
  const ms = drain(running.clock, running.now());
  if (ms > 0) running.store.updateQuietly((draft) => void (draft.counters.playMs += ms));
}

/** Starts counting play time for this store (once per page). */
export function startPlayClock(store: GameStore, now: () => number = Date.now): void {
  if (running) return;
  const clock = newClock(now(), document.visibilityState !== "hidden");
  running = { store, clock, now };
  const onInput = (): void => input(clock, now());
  window.addEventListener("keydown", onInput, { passive: true });
  window.addEventListener("pointerdown", onInput, { passive: true });
  window.addEventListener("pointermove", onInput, { passive: true });
  document.addEventListener("visibilitychange", () => {
    setVisible(clock, document.visibilityState !== "hidden", now());
    if (document.visibilityState === "hidden") flushPlayClock();
  });
  window.addEventListener("pagehide", flushPlayClock);
  window.setInterval(() => tick(clock, now()), TICK_MS);
  window.setInterval(flushPlayClock, FLUSH_MS);
}

/** Tests only: forget the running clock. */
export function stopPlayClockForTests(): void {
  running = undefined;
}

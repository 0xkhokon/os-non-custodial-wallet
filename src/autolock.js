// Auto-lock: the wallet locks itself whenever the user leaves it.
//
// There is deliberately NO manual "Lock wallet" button and NO "Remove
// wallet from this device" button. Leaving is enough: closing/reloading
// the page, navigating away, or backgrounding the tab/app clears the
// decrypted seed from memory, and coming back always requires the
// password. The encrypted vault itself stays in browser storage —
// auto-lock never deletes it.

/** Events that mean "the user is leaving" and must trigger a lock. */
export const AUTO_LOCK_EVENTS = ["pagehide", "beforeunload", "freeze"];

/**
 * Pure decision logic (unit-tested): should this event lock the wallet?
 * - visibilitychange: only when the page becomes hidden (tab/app
 *   backgrounded, screen switched away). Becoming visible again does
 *   not unlock anything — the password screen is already showing.
 * - pagehide / beforeunload / freeze: page close, reload, navigation
 *   away, or the browser freezing the page in the background.
 */
export function shouldAutoLock(eventType, visibilityState) {
  if (eventType === "visibilitychange") return visibilityState === "hidden";
  return AUTO_LOCK_EVENTS.includes(eventType);
}

/**
 * Install auto-lock listeners. `onLock` must be idempotent (several of
 * these events can fire for a single exit). Returns an uninstall
 * function. Targets are injectable for tests.
 */
export function installAutoLock({
  target = globalThis,
  doc = globalThis.document,
  onLock,
} = {}) {
  if (typeof onLock !== "function") {
    throw new Error("installAutoLock requires an onLock callback.");
  }
  const disposers = [];
  const listen = (obj, type, handler) => {
    if (!obj?.addEventListener) return;
    obj.addEventListener(type, handler);
    disposers.push(() => obj.removeEventListener?.(type, handler));
  };

  listen(doc, "visibilitychange", () => {
    if (shouldAutoLock("visibilitychange", doc.visibilityState)) onLock();
  });
  for (const type of AUTO_LOCK_EVENTS) {
    listen(target, type, () => {
      if (shouldAutoLock(type, doc?.visibilityState)) onLock();
    });
  }
  // `freeze` is fired on the document in some browsers.
  listen(doc, "freeze", () => onLock());

  return () => disposers.forEach((dispose) => dispose());
}

/**
 * Idle auto-lock: lock after `minutes` without user activity, even if
 * the tab stays open and visible. Activity = pointer/key/touch/wheel.
 * minutes <= 0 disables the idle timer (leaving still locks).
 * Returns an uninstall function. Timers/target injectable for tests.
 */
export const IDLE_ACTIVITY_EVENTS = ["pointerdown", "keydown", "touchstart", "wheel"];
export function installIdleAutoLock({
  minutes = 0,
  onLock,
  target = globalThis,
  setTimer = globalThis.setTimeout,
  clearTimer = globalThis.clearTimeout,
} = {}) {
  if (typeof onLock !== "function") throw new Error("installIdleAutoLock requires an onLock callback.");
  if (!minutes || minutes <= 0) return () => {};
  let timer = null;
  const arm = () => {
    if (timer !== null) clearTimer(timer);
    timer = setTimer(() => onLock(), minutes * 60_000);
  };
  const disposers = [];
  for (const type of IDLE_ACTIVITY_EVENTS) {
    if (!target?.addEventListener) break;
    target.addEventListener(type, arm, { passive: true });
    disposers.push(() => target.removeEventListener?.(type, arm));
  }
  arm();
  return () => {
    if (timer !== null) clearTimer(timer);
    disposers.forEach((d) => d());
  };
}

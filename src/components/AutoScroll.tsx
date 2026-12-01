"use client";

import { useEffect } from "react";
import { useReducedMotion } from "motion/react";
import { useLoading, useScrollControls } from "./Providers";

// When the visitor goes quiet, the page carries on down by itself. Through the
// hero's portal flight it keeps the flight's pace; after that it slows right
// down to a showing pace, and it stops for a few seconds wherever a section
// asks it to (data-autoscroll-hold="ms") — easing into each stop and out of
// it — so the work and the features can actually be looked at. A section can
// also set its own pace while it fills the middle of the screen
// (data-autoscroll-speed="px/s"), as the long pinned reveal does. Each stop
// announces itself with an "autoscroll:hold" event, which lets a section use
// the pause (the case studies flip from website to portal). A stop lines its
// element's top up near the top of the screen — or, if it marks something
// inside as its subject (data-autoscroll-anchor), centres that subject and
// keeps it centred for the whole stop, even when the flip moves it.
//
// The first touch of the wheel, a finger, a key or a click hands the page back
// at once; it waits for the visitor to be idle again before it moves on. It
// pauses in a background tab and, on desktop, in an unfocused window; it never
// fights a form being typed into, an open menu, or the reduced-motion
// preference. It stops at the bottom.
//
// Add ?debug=autoscroll to the URL to see, on the page itself, what it is
// doing and why — the only practical way to check it on a real phone.

const FLIGHT_SPEED = 200; // px/s through the hero's portal flight
const TOUR_SPEED = 75; // px/s for the rest of the page: slow enough to look
const IDLE = 4500; // ms of no input before the page starts moving on its own
const EASE = 600; // ms time-constant for every change of speed
const STRAY = 48; // px the page may move on its own account before we call it the visitor's doing
const STOP_LINE = 0.14; // a stop happens when its element's top reaches 14% down the screen
const BRAKE = 160; // px before a stop where the scroll starts slowing into it

export type AutoScrollHold = { el: HTMLElement; ms: number };

// ?debug=autoscroll: a small readout in the corner of the page
function debugReadout() {
  if (new URLSearchParams(window.location.search).get("debug") !== "autoscroll") return null;
  const box = document.createElement("div");
  box.setAttribute(
    "style",
    "position:fixed;left:8px;bottom:8px;z-index:2147483647;max-width:calc(100vw - 16px);padding:8px 10px;" +
      "font:11px/1.45 ui-monospace,monospace;white-space:pre;border-radius:8px;pointer-events:none;" +
      "background:rgb(var(--ground-rgb)/0.88);color:var(--light);border:1px solid rgb(var(--light-rgb)/0.45)",
  );
  document.body.appendChild(box);
  return box;
}

export function AutoScroll() {
  const { loaded } = useLoading();
  const { scrollTo } = useScrollControls();
  const reduce = useReducedMotion();

  // the readout also covers the cases where the scroll never starts at all
  useEffect(() => {
    if (!reduce && loaded) return;
    const box = debugReadout();
    if (!box) return;
    box.textContent = reduce
      ? "auto-scroll: OFF\nreason: Reduce Motion is on in this device's settings"
      : "auto-scroll: waiting for the page to finish loading";
    return () => box.remove();
  }, [loaded, reduce]);

  useEffect(() => {
    if (!loaded || reduce) return;

    const root = document.documentElement;
    const r = {
      pos: 0,
      setY: 0,
      v: 0,
      last: performance.now(),
      input: performance.now(),
      holdUntil: 0,
      held: null as HTMLElement | null,
    };
    const done = new WeakSet<Element>(); // stops already made on this pass down
    let down = false;

    // A phone or tablet shows one tab at a time, and iOS (Safari and in-app
    // browsers alike) doesn't report window focus reliably, so the focus check
    // only applies where a mouse can wander off to another window.
    const desktop = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    const touch = () => {
      r.input = performance.now();
      r.v = 0;
      r.holdUntil = 0;
      r.held = null;
    };

    // how far a stop still is from where it should sit on screen (px; ≤ 0 = there)
    const offsetOf = (el: HTMLElement) => {
      const vh = window.innerHeight;
      const subject = el.querySelector<HTMLElement>("[data-autoscroll-anchor]");
      if (!subject) return el.getBoundingClientRect().top - vh * STOP_LINE;
      const b = subject.getBoundingClientRect();
      // centred; a subject taller than the screen lines up near the top instead
      return b.height > vh * 0.9 ? b.top - vh * 0.05 : b.top + b.height / 2 - vh / 2;
    };
    // A finger is tracked through the touch events instead of pointer
    // events: iOS doesn't always send the pointerup when Safari takes a touch
    // over for scrolling (or the swipe ends on its toolbar), which would leave
    // the page believing a finger is down forever, and never moving again.
    const press = (e: PointerEvent) => {
      if (e.pointerType !== "touch") down = true;
      touch();
    };
    const release = () => {
      down = false;
      touch();
    };
    const typing = () => {
      const a = document.activeElement;
      return a instanceof HTMLElement && a.matches("input, textarea, select, [contenteditable='true']");
    };

    const opts = { passive: true } as const;
    window.addEventListener("wheel", touch, opts);
    window.addEventListener("touchstart", touch, opts);
    window.addEventListener("touchmove", touch, opts);
    window.addEventListener("touchend", touch, opts);
    window.addEventListener("keydown", touch);
    window.addEventListener("pointerdown", press);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    // coming back to the tab restarts the wait, so it never lurches on return
    window.addEventListener("focus", touch);
    window.addEventListener("blur", touch);
    document.addEventListener("visibilitychange", touch);

    // On phones and tablets the page is moved with a plain window.scrollTo,
    // the most widely supported form (Lenis doesn't smooth touch scrolling
    // anyway, and some iOS versions reject the "instant" behaviour it uses).
    const move = (to: number) => (desktop ? scrollTo(to, true) : window.scrollTo(0, to));

    const box = debugReadout();
    let status = "";
    let nextReport = 0;
    const report = (now: number, y: number) => {
      if (!box || now < nextReport) return;
      nextReport = now + 200;
      const idle = Math.max(0, IDLE - (now - r.input)) / 1000;
      box.textContent = [
        `auto-scroll: ${status}`,
        `speed ${Math.round(r.v)} px/s · scrollY ${Math.round(y)}`,
        `idle wait ${idle.toFixed(1)}s · finger/mouse down: ${down}`,
        `touch device: ${!desktop} · focus: ${document.hasFocus()} · hidden: ${document.hidden}`,
        `page locked (menu): ${root.classList.contains("lenis-stopped")}`,
      ].join("\n");
    };

    let frame = requestAnimationFrame(function tick(now) {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(now - r.last, 64);
      r.last = now;
      const y = window.scrollY;

      // the visitor is here, the tab is in the background, or the page is
      // locked (menu open): just keep our place
      const paused = down
        ? "paused (finger or mouse is down)"
        : now - r.input < IDLE
          ? "waiting for you to stop touching"
          : document.hidden
            ? "paused (tab in the background)"
            : desktop && !document.hasFocus()
              ? "paused (window not focused)"
              : root.classList.contains("lenis-stopped")
                ? "paused (menu open / page locked)"
                : typing()
                  ? "paused (typing in a form)"
                  : "";
      if (paused) {
        status = paused;
        report(now, y);
        r.pos = r.setY = y;
        return;
      }
      // a stop is under way: stay put, but keep its subject framed (the
      // website-to-portal flip can shift it)
      if (now < r.holdUntil) {
        r.v = 0;
        const off = r.held ? offsetOf(r.held) : 0;
        if (Math.abs(off) > 2) {
          const step = Math.sign(off) * Math.min(Math.abs(off) * (1 - Math.exp(-dt / 300)), (240 * dt) / 1000);
          r.pos = r.setY = Math.max(0, Math.min(root.scrollHeight - window.innerHeight, y + step));
          move(r.pos);
        } else {
          r.pos = r.setY = y;
        }
        status = "stopped on a section";
        report(now, y);
        return;
      }
      r.held = null;
      // something other than us moved the page — an anchor link, the scrollbar
      if (Math.abs(y - r.setY) > STRAY) {
        touch();
        status = "you scrolled — handing control back";
        report(now, y);
        return;
      }
      const max = root.scrollHeight - window.innerHeight;
      if (y >= max - 1) {
        r.v = 0;
        r.pos = r.setY = y;
        status = "at the bottom";
        report(now, y);
        return;
      }

      // pace: the flight's speed inside the hero's track, the showing pace after it
      const hero = document.getElementById("top");
      const flightEnd = hero ? hero.offsetHeight - window.innerHeight : 0;
      let target = y < flightEnd ? FLIGHT_SPEED : TOUR_SPEED;
      const mid = window.innerHeight / 2;
      for (const el of document.querySelectorAll<HTMLElement>("[data-autoscroll-speed]")) {
        const b = el.getBoundingClientRect();
        if (b.top < mid && b.bottom > mid) target = Number(el.dataset.autoscrollSpeed) || target;
      }

      // stops: brake into the next one, then hold there
      for (const el of document.querySelectorAll<HTMLElement>("[data-autoscroll-hold]")) {
        const top = offsetOf(el);
        if (top > BRAKE * 2) done.delete(el); // scrolled back above it: it may stop again
        if (done.has(el) || top > BRAKE) continue;
        if (top > 0) {
          target *= Math.max(0.12, top / BRAKE);
        } else if (top > -BRAKE) {
          done.add(el);
          const ms = Number(el.dataset.autoscrollHold) || 2500;
          r.holdUntil = now + ms;
          r.held = el;
          r.v = 0;
          window.dispatchEvent(new CustomEvent<AutoScrollHold>("autoscroll:hold", { detail: { el, ms } }));
          return;
        } else {
          done.add(el); // already well past it (the visitor scrolled here)
        }
      }

      r.v += (target - r.v) * (1 - Math.exp(-dt / EASE));
      r.pos = r.setY = Math.min(max, r.pos + (r.v * dt) / 1000);
      move(r.pos);
      status = "RUNNING";
      report(now, y);
    });

    return () => {
      cancelAnimationFrame(frame);
      box?.remove();
      window.removeEventListener("wheel", touch);
      window.removeEventListener("touchstart", touch);
      window.removeEventListener("touchmove", touch);
      window.removeEventListener("touchend", touch);
      window.removeEventListener("keydown", touch);
      window.removeEventListener("pointerdown", press);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("focus", touch);
      window.removeEventListener("blur", touch);
      document.removeEventListener("visibilitychange", touch);
    };
  }, [loaded, reduce, scrollTo]);

  return null;
}

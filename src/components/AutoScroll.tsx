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
// the pause (the case studies flip from website to portal).
//
// The first touch of the wheel, a finger, a key or a click hands the page back
// at once; it waits for the visitor to be idle again before it moves on. It
// pauses in a background tab and, on desktop, in an unfocused window; it never
// fights a form being typed into, an open menu, or the reduced-motion
// preference. It stops at the bottom.

const FLIGHT_SPEED = 200; // px/s through the hero's portal flight
const TOUR_SPEED = 75; // px/s for the rest of the page: slow enough to look
const IDLE = 4500; // ms of no input before the page starts moving on its own
const EASE = 600; // ms time-constant for every change of speed
const STRAY = 48; // px the page may move on its own account before we call it the visitor's doing
const STOP_LINE = 0.14; // a stop happens when its element's top reaches 14% down the screen
const BRAKE = 160; // px before a stop where the scroll starts slowing into it

export type AutoScrollHold = { el: HTMLElement; ms: number };

export function AutoScroll() {
  const { loaded } = useLoading();
  const { scrollTo } = useScrollControls();
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!loaded || reduce) return;

    const root = document.documentElement;
    const r = { pos: 0, setY: 0, v: 0, last: performance.now(), input: performance.now(), holdUntil: 0 };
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
    };
    const press = () => {
      down = true;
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
    window.addEventListener("touchmove", touch, opts);
    window.addEventListener("keydown", touch);
    window.addEventListener("pointerdown", press);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    // coming back to the tab restarts the wait, so it never lurches on return
    window.addEventListener("focus", touch);
    window.addEventListener("blur", touch);
    document.addEventListener("visibilitychange", touch);

    let frame = requestAnimationFrame(function tick(now) {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(now - r.last, 64);
      r.last = now;
      const y = window.scrollY;

      // the visitor is here, the tab is in the background, a stop is under
      // way, or the page is locked (menu open): just keep our place
      if (
        down ||
        now - r.input < IDLE ||
        now < r.holdUntil ||
        document.hidden ||
        (desktop && !document.hasFocus()) ||
        root.classList.contains("lenis-stopped") ||
        typing()
      ) {
        if (now < r.holdUntil) r.v = 0;
        r.pos = r.setY = y;
        return;
      }
      // something other than us moved the page — an anchor link, the scrollbar
      if (Math.abs(y - r.setY) > STRAY) {
        touch();
        return;
      }
      const max = root.scrollHeight - window.innerHeight;
      if (y >= max - 1) {
        r.v = 0;
        r.pos = r.setY = y;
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
      const line = window.innerHeight * STOP_LINE;
      for (const el of document.querySelectorAll<HTMLElement>("[data-autoscroll-hold]")) {
        const top = el.getBoundingClientRect().top - line;
        if (top > BRAKE * 2) done.delete(el); // scrolled back above it: it may stop again
        if (done.has(el) || top > BRAKE) continue;
        if (top > 0) {
          target *= Math.max(0.12, top / BRAKE);
        } else if (top > -BRAKE) {
          done.add(el);
          const ms = Number(el.dataset.autoscrollHold) || 2500;
          r.holdUntil = now + ms;
          r.v = 0;
          window.dispatchEvent(new CustomEvent<AutoScrollHold>("autoscroll:hold", { detail: { el, ms } }));
          return;
        } else {
          done.add(el); // already well past it (the visitor scrolled here)
        }
      }

      r.v += (target - r.v) * (1 - Math.exp(-dt / EASE));
      r.pos = r.setY = Math.min(max, r.pos + (r.v * dt) / 1000);
      scrollTo(r.pos, true);
    });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("wheel", touch);
      window.removeEventListener("touchmove", touch);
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

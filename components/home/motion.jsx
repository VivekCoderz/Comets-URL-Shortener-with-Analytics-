"use client";

import { useEffect, useRef, useState } from "react";

// Small animation helpers for the home page. No library: an
// IntersectionObserver tells us when a block scrolls into view, and the CSS
// in app/globals.css does the actual movement.
//
// Never hide text until it is scrolled into view: on a phone, a quick scroll
// then shows an empty page. Only decoration may wait.

// The bars inside (class "bar") grow the first time they appear on screen.
export function GrowBars({ className = "", children }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect(); // animate once
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={`${visible ? "bars-visible" : ""} ${className}`}>
      {children}
    </div>
  );
}

// Counts from 0 to `value` when it becomes visible (ease-out, ~1.6 s).
const numberFormat = new Intl.NumberFormat("en-IN");

export function CountUp({ value, suffix = "", className = "" }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element || !Number.isFinite(value)) return;
    let frame;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const step = (now) => {
        const progress = Math.min((now - start) / 1600, 1);
        setShown(Math.round(value * (1 - Math.pow(1 - progress, 3))));
        if (progress < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {numberFormat.format(shown)}
      {suffix}
    </span>
  );
}

// Cycles through words with a blur-in animation ("short", "trackable", …).
export function RotatingWord({ words, interval = 2200, className = "" }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(
      () => setIndex((i) => (i + 1) % words.length),
      interval,
    );
    return () => clearInterval(timer);
  }, [words.length, interval]);

  return (
    <span className="relative inline-grid overflow-hidden align-bottom">
      {/* Invisible longest word keeps the width steady. */}
      <span aria-hidden="true" className="invisible col-start-1 row-start-1">
        {words.reduce((a, b) => (b.length > a.length ? b : a))}
      </span>
      <span
        key={index}
        className={`animate-word col-start-1 row-start-1 ${className}`}
      >
        {words[index]}
      </span>
    </span>
  );
}

// Card with a soft light that follows the mouse.
export function SpotlightCard({ className = "", children }) {
  function onMove(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty(
      "--x",
      `${event.clientX - rect.left}px`,
    );
    event.currentTarget.style.setProperty(
      "--y",
      `${event.clientY - rect.top}px`,
    );
  }

  return (
    <div
      onMouseMove={onMove}
      className={`group relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] transition-colors duration-300 hover:border-white/20 ${className}`}
    >
      <div className="spotlight pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      <div className="relative h-full">{children}</div>
    </div>
  );
}

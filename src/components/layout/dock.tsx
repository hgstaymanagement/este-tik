"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";

export const SECTIONS = [
  ["dashboard", "Dashboard"], ["contacts", "Contacts"], ["properties", "Properties"],
  ["matching", "Matching"], ["follow-ups", "Follow-ups"], ["deals", "Deals"], ["reports", "Reports"],
] as const;

export function Dock() {
  const path = usePathname();
  const nav = useRef<HTMLElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);
  // Respond on press, not on release: the indicator moves the instant a tab is touched.
  const [press, setPress] = useState<{ slug: string; from: string } | null>(null);
  const route = SECTIONS.find(([s]) => path === `/${s}`)?.[0];
  const current = press && press.from === path ? press.slug : route;

  useLayoutEffect(() => {
    const el = nav.current?.querySelector<HTMLElement>(`[data-slug="${current}"]`);
    const p = pill.current;
    if (!p) return;
    if (!el) { p.style.opacity = "0"; return; }
    if (!placed.current) p.style.transition = "none"; // first paint: no slide-in
    p.style.opacity = "1";
    p.style.width = `${el.offsetWidth}px`;
    p.style.transform = `translateX(${el.offsetLeft}px)`;
    if (!placed.current) { void p.offsetWidth; p.style.transition = ""; placed.current = true; }
  }, [current]);

  return (
    <>
      <div className="edge-fade" aria-hidden />
      <nav className="dock" aria-label="Primary" ref={nav}>
        <span className="dock-pill" ref={pill} aria-hidden />
        {SECTIONS.map(([slug, label]) => (
          <Link
            key={slug}
            href={`/${slug}`}
            data-slug={slug}
            data-active={current === slug ? "" : undefined}
            aria-current={route === slug ? "page" : undefined}
            onPointerDown={() => setPress({ slug, from: path })}
            onPointerCancel={() => setPress(null)}
          >
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}

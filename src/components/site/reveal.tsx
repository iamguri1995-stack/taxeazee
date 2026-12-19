"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Fades sections in as they scroll into view. Elements opt in with a `data-reveal` attribute;
 * `data-reveal-delay` (ms) staggers items in a row. Content is never hidden without JavaScript,
 * because the hiding style only applies once <html> carries the `reveal-on` class set here.
 */
export function ScrollReveal() {
  const pathname = usePathname();
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;
    root.classList.add("reveal-on");
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    const scan = () => document.querySelectorAll<HTMLElement>("[data-reveal]:not(.is-in)").forEach((el) => {
      const d = el.dataset.revealDelay;
      if (d) el.style.transitionDelay = `${d}ms`;
      // Anything already on screen at load shows straight away, without a jump.
      if (el.getBoundingClientRect().top < window.innerHeight * 0.9) el.classList.add("is-in");
      else io.observe(el);
    });
    scan();
    const mo = new MutationObserver(() => scan());
    mo.observe(document.getElementById("main") ?? document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, [pathname]);
  return null;
}

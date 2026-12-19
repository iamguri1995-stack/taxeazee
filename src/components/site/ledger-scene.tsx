"use client";
import { useEffect, useRef } from "react";

/**
 * "Ledger field": a slowly breathing grid of columns, like an architect's model of a bar chart.
 * Three.js is loaded only in the browser, after the page is interactive.
 * - Pauses when off-screen or when the tab is hidden.
 * - Draws a single still frame when the visitor prefers reduced motion.
 * - Renders nothing if WebGL is unavailable (the page looks complete without it).
 */
type Variant = "hero" | "band";
const CONFIG = {
  hero: { cols: 26, rows: 18, mobileCols: 16, mobileRows: 12, maxH: 1.05, speed: 1, fov: 32, cam: [2.5, 9, 12.5] as const, look: [0.5, 0, 0.5] as const, shift: 4.2, accentShare: 0.04 },
  band: { cols: 34, rows: 9, mobileCols: 22, mobileRows: 6, maxH: 0.7, speed: 0.6, fov: 30, cam: [1.5, 6.5, 10] as const, look: [1.5, 0, 0] as const, shift: 5, accentShare: 0.03 },
};

export function LedgerScene({ variant = "hero", className = "" }: { variant?: Variant; className?: string }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let disposed = false;
    let cleanup = () => {};

    // Hidden by CSS (e.g. the home hero on phones): don't download or start anything.
    if (!el.clientWidth || !el.clientHeight) return;
    (async () => {
      const THREE = await import("three");
      if (disposed) return;
      const cfg = CONFIG[variant];
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const small = window.innerWidth < 768;
      const cols = small ? cfg.mobileCols : cfg.cols;
      const rows = small ? cfg.mobileRows : cfg.rows;

      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
      } catch {
        return; // no WebGL: keep the plain background
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 1.75));
      renderer.setClearColor(0x000000, 0);
      renderer.domElement.style.opacity = "0";
      renderer.domElement.style.transition = "opacity 1.2s ease";
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.fog = new THREE.Fog(0xffffff, 9, 24);
      const camera = new THREE.PerspectiveCamera(cfg.fov, 1, 0.1, 60);
      const look = new THREE.Vector3(...cfg.look);

      scene.add(new THREE.HemisphereLight(0xffffff, 0xdbe5ff, 1.6));
      const sun = new THREE.DirectionalLight(0xffffff, 1.4);
      sun.position.set(-6, 10, 4);
      scene.add(sun);

      // Columns
      const gap = 0.56;
      const geo = new THREE.BoxGeometry(0.34, 1, 0.34);
      geo.translate(0, 0.5, 0); // grow upwards from the floor
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, flatShading: true });
      const count = cols * rows;
      const mesh = new THREE.InstancedMesh(geo, mat, count);
      const paper = new THREE.Color(0xeef3ff);
      const ink = new THREE.Color(0xb9ccff);
      const teal = new THREE.Color(0x12b393);
      const seed = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
      const accent: boolean[] = [];
      const offX = ((cols - 1) * gap) / 2;
      const offZ = ((rows - 1) * gap) / 2;
      const c = new THREE.Color();
      for (let i = 0; i < count; i++) {
        const isAccent = seed(i) < cfg.accentShare;
        accent.push(isAccent);
        mesh.setColorAt(i, isAccent ? teal : c.copy(paper).lerp(ink, seed(i + 999) * 0.55));
      }
      mesh.position.x = cfg.shift;
      scene.add(mesh);

      // Thin ruled floor, like ledger paper
      const lines: number[] = [];
      for (let r = 0; r <= rows; r++) { const z = r * gap - offZ - gap / 2; lines.push(-offX - gap, 0, z, offX + gap, 0, z); }
      const lgeo = new THREE.BufferGeometry();
      lgeo.setAttribute("position", new THREE.Float32BufferAttribute(lines, 3));
      const lmat = new THREE.LineBasicMaterial({ color: 0x8aa9ff, transparent: true, opacity: 0.28 });
      const rule = new THREE.LineSegments(lgeo, lmat);
      rule.position.x = cfg.shift;
      scene.add(rule);

      const m = new THREE.Matrix4();
      const heights = (t: number) => {
        for (let r = 0, i = 0; r < rows; r++) for (let q = 0; q < cols; q++, i++) {
          const x = q * gap - offX, z = r * gap - offZ;
          // Two slow waves crossing: reads like a moving chart, never random noise.
          const w = 0.5 + 0.5 * Math.sin(q * 0.32 + t * 0.55) * Math.cos(r * 0.38 - t * 0.35);
          const lift = accent[i] ? 0.25 + 0.2 * Math.sin(t * 0.9 + i) : 0;
          const h = 0.08 + cfg.maxH * w * w + lift;
          m.makeScale(1, h, 1).setPosition(x, 0, z);
          mesh.setMatrixAt(i, m);
        }
        mesh.instanceMatrix.needsUpdate = true;
      };

      // Pointer and scroll parallax (eased, small)
      const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
      const onPointer = (e: PointerEvent) => { target.x = e.clientX / window.innerWidth - 0.5; target.y = e.clientY / window.innerHeight - 0.5; };
      window.addEventListener("pointermove", onPointer, { passive: true });

      const resize = () => {
        const w = el.clientWidth, h = el.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      const ro = new ResizeObserver(resize);
      ro.observe(el);
      resize();

      const place = () => {
        cur.x += (target.x - cur.x) * 0.04;
        cur.y += (target.y - cur.y) * 0.04;
        const scroll = Math.min(window.scrollY / 600, 1);
        camera.position.set(cfg.cam[0] + cur.x * 1.2, cfg.cam[1] - cur.y * 0.6 + scroll * 1.2, cfg.cam[2] - scroll * 0.8);
        camera.lookAt(look);
      };

      let visible = true, raf = 0, last = performance.now(), t = 4;
      const frame = (now: number) => {
        raf = 0;
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        t += dt * cfg.speed;
        heights(t);
        place();
        renderer.render(scene, camera);
        if (visible && !document.hidden) raf = requestAnimationFrame(frame);
      };
      const start = () => { if (!raf && !reduced && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); });
      io.observe(el);
      const onVis = () => start();
      document.addEventListener("visibilitychange", onVis);

      // First frame, then fade in
      heights(t); place(); renderer.render(scene, camera);
      requestAnimationFrame(() => { renderer.domElement.style.opacity = "1"; });
      start();

      cleanup = () => {
        cancelAnimationFrame(raf);
        io.disconnect(); ro.disconnect();
        window.removeEventListener("pointermove", onPointer);
        document.removeEventListener("visibilitychange", onVis);
        geo.dispose(); mat.dispose(); lgeo.dispose(); lmat.dispose(); mesh.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => { disposed = true; cleanup(); };
  }, [variant]);

  return <div ref={host} aria-hidden className={`pointer-events-none ${className}`} />;
}

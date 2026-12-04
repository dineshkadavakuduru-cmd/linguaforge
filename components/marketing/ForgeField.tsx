"use client";

import { useEffect, useRef, useState } from "react";
import type { WebGLRenderer } from "three";

/**
 * The landing page's only decorative 3D: a slow constellation of points joined by
 * hairline strokes. It is dynamically imported, renders once, pauses off-screen,
 * and is replaced by a static drawing when WebGL is unavailable, the viewport is
 * small, or the person prefers reduced motion.
 */
export function ForgeField({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [staticFallback, setStaticFallback] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const narrow = window.matchMedia("(max-width: 767px)").matches;
    if (reduceMotion || narrow) return;

    let disposed = false;
    let frame = 0;
    let renderer: WebGLRenderer | null = null;
    let observer: IntersectionObserver | null = null;
    let visible = true;

    async function boot() {
      try {
        const THREE = await import("three");
        if (disposed) return;

        const width = canvas!.clientWidth;
        const height = canvas!.clientHeight;
        renderer = new THREE.WebGLRenderer({ canvas: canvas!, alpha: true, antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(width, height, false);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
        camera.position.set(0, 0, 13);

        const count = 54;
        const positions = new Float32Array(count * 3);
        const points: InstanceType<typeof THREE.Vector3>[] = [];
        for (let index = 0; index < count; index += 1) {
          const angle = index * 2.399963;
          const radius = 2.4 + ((index * 37) % 100) / 22;
          const point = new THREE.Vector3(
            Math.cos(angle) * radius * 0.95,
            Math.sin(angle) * radius * 0.62,
            ((index * 53) % 100) / 18 - 2.7,
          );
          points.push(point);
          positions[index * 3] = point.x;
          positions[index * 3 + 1] = point.y;
          positions[index * 3 + 2] = point.z;
        }

        const dotGeometry = new THREE.BufferGeometry();
        dotGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        const dotMaterial = new THREE.PointsMaterial({
          color: 0xb8341b,
          size: 0.075,
          transparent: true,
          opacity: 0.85,
          sizeAttenuation: true,
        });
        const dots = new THREE.Points(dotGeometry, dotMaterial);
        scene.add(dots);

        const linePositions: number[] = [];
        for (let first = 0; first < points.length; first += 1) {
          for (let second = first + 1; second < points.length; second += 1) {
            if (points[first].distanceTo(points[second]) < 2.35) {
              linePositions.push(
                points[first].x, points[first].y, points[first].z,
                points[second].x, points[second].y, points[second].z,
              );
            }
          }
        }
        const lineGeometry = new THREE.BufferGeometry();
        lineGeometry.setAttribute("position", new THREE.Float32BufferAttribute(linePositions, 3));
        const lineMaterial = new THREE.LineBasicMaterial({
          color: 0x565d52,
          transparent: true,
          opacity: 0.28,
        });
        const lines = new THREE.LineSegments(lineGeometry, lineMaterial);
        scene.add(lines);

        const pointer = { x: 0, y: 0 };
        const onPointer = (event: PointerEvent) => {
          pointer.x = (event.clientX / window.innerWidth - 0.5) * 0.5;
          pointer.y = (event.clientY / window.innerHeight - 0.5) * 0.5;
        };
        window.addEventListener("pointermove", onPointer, { passive: true });

        observer = new IntersectionObserver((entries) => {
          visible = entries[0]?.isIntersecting ?? true;
        });
        observer.observe(canvas!);

        let elapsed = 0;
        const tick = () => {
          if (disposed) return;
          frame = requestAnimationFrame(tick);
          if (!visible) return;
          elapsed += 0.0026;
          dots.rotation.y = elapsed + pointer.x;
          lines.rotation.y = dots.rotation.y;
          dots.rotation.x = Math.sin(elapsed * 0.7) * 0.08 + pointer.y * 0.2;
          lines.rotation.x = dots.rotation.x;
          renderer!.render(scene, camera);
        };
        tick();
        setStaticFallback(false);

        return () => {
          window.removeEventListener("pointermove", onPointer);
        };
      } catch {
        setStaticFallback(true);
      }
    }

    let cleanup: (() => void) | undefined;
    void boot().then((result) => {
      cleanup = result;
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      cleanup?.();
      observer?.disconnect();
      renderer?.dispose();
    };
  }, []);

  return (
    <div className={className} aria-hidden="true">
      <canvas ref={canvasRef} className={staticFallback ? "hidden h-full w-full" : "h-full w-full"} />
      {staticFallback ? (
        <svg viewBox="0 0 360 360" className="h-full w-full text-line" fill="none">
          <circle cx="180" cy="180" r="128" stroke="currentColor" strokeWidth="0.8" />
          <circle cx="180" cy="180" r="86" stroke="currentColor" strokeWidth="0.6" strokeDasharray="2 6" />
          {[
            [92, 148], [180, 62], [266, 140], [236, 248], [130, 268], [78, 220],
            [180, 180], [206, 118], [150, 204], [262, 196], [112, 104], [206, 292],
          ].map(([x, y], index) => (
            <circle key={index} cx={x} cy={y} r={index % 4 === 0 ? 3 : 2} fill={index % 3 === 0 ? "#b8341b" : "currentColor"} />
          ))}
          <path d="M92 148 180 62 266 140 206 118M92 148 78 220 130 268 236 248 266 140M180 180 206 118M180 180 150 204 78 220M180 180 236 248" stroke="currentColor" strokeWidth="0.7" />
        </svg>
      ) : null}
    </div>
  );
}

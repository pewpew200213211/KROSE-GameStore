"use client";

import { useEffect, useRef, useState } from "react";
import Matter from "matter-js";
import { toPng } from "html-to-image";

export function useGravity() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Matter.Engine | null>(null);
  const runnerRef = useRef<Matter.Runner | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const requestRef = useRef<number>(0);
  const imageCache = useRef<Map<Matter.Body, HTMLImageElement>>(new Map());

  const [isGravityOn, setIsGravityOn] = useState(false);

  useEffect(() => {
    return () => {
      cleanup();
    };
  }, []);

  const cleanup = () => {
    if (requestRef.current) cancelAnimationFrame(requestRef.current);
    if (runnerRef.current) Matter.Runner.stop(runnerRef.current);
    if (engineRef.current) Matter.Engine.clear(engineRef.current);
    if (canvasRef.current) canvasRef.current.remove();
    imageCache.current.clear();

    // Hard Reload to purge matter.js state completely
    window.location.reload();
  };

  const startGravity = async () => {
    console.log("[GRAVITY] Starting gravity engine...");
    if (!sceneRef.current) {
      console.error("[GRAVITY] sceneRef.current is null!");
      return;
    }

    console.log("[GRAVITY] Setting isGravityOn to true");
    setIsGravityOn(true);

    try {
      // Setup Matter
      const Engine = Matter.Engine,
        Runner = Matter.Runner,
        Bodies = Matter.Bodies,
        Composite = Matter.Composite,
        Mouse = Matter.Mouse,
        MouseConstraint = Matter.MouseConstraint;

      const engine = Engine.create();
      engineRef.current = engine;
      const world = engine.world;

      // Use window dimensions for exact boundaries
      const width = window.innerWidth;
      const height = window.innerHeight;

      // Custom Canvas
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.style.position = "fixed";
      canvas.style.top = "0";
      canvas.style.left = "0";
      canvas.style.pointerEvents = "auto";
      canvas.style.zIndex = "50"; // z-50 as requested
      sceneRef.current.appendChild(canvas);
      canvasRef.current = canvas;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        console.error("[GRAVITY] Failed to get canvas context!");
        return;
      }

      // Capture Elements with html-to-image
      const elements = document.querySelectorAll(".gravity-element");
      console.log(`[GRAVITY] Found ${elements.length} gravity elements`);
      const bodies: Matter.Body[] = [];

      for (const el of Array.from(elements)) {
        const rect = el.getBoundingClientRect();

        try {
          // Capture element as PNG string
          const dataUrl = await toPng(el as HTMLElement, {
            backgroundColor: "transparent",
            width: rect.width,
            height: rect.height,
            style: {
              // Force visibility during capture just in case
              visibility: "visible",
              opacity: "1",
              background: window.getComputedStyle(el).background
            }
          });

          // Convert data URL to image
          const img = new Image();
          img.src = dataUrl;

          // Wait for image to load
          await new Promise((resolve) => {
            img.onload = resolve;
          });

          // Check for "NEW SEASON" or "TOP UP" text for density tuning
          const text = (el as HTMLElement).innerText || "";

          const body = Bodies.rectangle(
            rect.x + rect.width / 2,
            rect.y + rect.height / 2,
            rect.width,
            rect.height,
            {
              angle: 0,
              density: rect.width * rect.height * 0.001 * (text.includes("TOP UP") ? 2 : 1), // Higher density for TOP UP
              restitution: 0.6, // Higher bounciness for premium feel
              friction: 0.2,    // Friction 0.2 as requested
              frictionAir: 0.01,
              render: {
                // Store reference to image
                sprite: {
                  texture: img.src,
                  xScale: 1,
                  yScale: 1,
                },
              },
            }
          );

          // Store image in cache for rendering
          imageCache.current.set(body, img);
          bodies.push(body);

          // Hide original element ONLY after success
          (el as HTMLElement).style.opacity = '0';
          (el as HTMLElement).style.pointerEvents = "none"; // Also disable pointer events

        } catch (err) {
          console.error("[GRAVITY] Failed to snapshot element:", el, err);
          // Fallback: Create simple colored body if snapshot fails
          const body = Bodies.rectangle(
            rect.x + rect.width / 2,
            rect.y + rect.height / 2,
            rect.width,
            rect.height,
            {
              isStatic: false,
              render: { fillStyle: '#a855f7' }
            }
          );
          bodies.push(body);
        }

        // Check for "NEW SEASON" text swap
        const text = (el as HTMLElement).innerText || "";
        if (text && text.toUpperCase().includes("NEW SEASON")) {
          console.log(`[GRAVITY] Swapping "${text}" to "REFRESH"`);
        }

        // Hide DOM element (use display: none to prevent phantom clicks)
        (el as HTMLElement).style.display = "none";
        (el as HTMLElement).style.pointerEvents = "none";
      }

      // Walls & Ground (100px thick for containment)
      const wallThickness = 100;
      const ground = Bodies.rectangle(width / 2, height + wallThickness / 2, width, wallThickness, { isStatic: true });
      const leftWall = Bodies.rectangle(-wallThickness / 2, height / 2, wallThickness, height, { isStatic: true });
      const rightWall = Bodies.rectangle(width + wallThickness / 2, height / 2, wallThickness, height, { isStatic: true });
      const topWall = Bodies.rectangle(width / 2, -wallThickness / 2, width, wallThickness, { isStatic: true });

      Composite.add(world, [...bodies, ground, leftWall, rightWall, topWall]);

      // Mouse
      const mouse = Mouse.create(canvas);
      const mouseConstraint = MouseConstraint.create(engine, {
        mouse: mouse,
        constraint: {
          stiffness: 0.2,
          render: { visible: false },
        },
      });
      Composite.add(world, mouseConstraint);

      // Runner
      const runner = Runner.create();
      runnerRef.current = runner;
      Runner.run(runner, engine);

      // Render Loop with actual images
      const renderLoop = () => {
        if (!ctx) return;
        ctx.clearRect(0, 0, width, height);

        // Draw bodies
        const allBodies = Composite.allBodies(world);
        allBodies.forEach((body) => {
          if (body.isStatic || body.label === "Mouse Constraint") return;

          const img = imageCache.current.get(body);
          if (!img) return;

          ctx.save();
          ctx.translate(body.position.x, body.position.y);
          ctx.rotate(body.angle);

          const w = body.bounds.max.x - body.bounds.min.x;
          const h = body.bounds.max.y - body.bounds.min.y;

          // Draw the captured image
          ctx.drawImage(img, -w / 2, -h / 2, w, h);

          ctx.restore();
        });

        requestRef.current = requestAnimationFrame(renderLoop);
      };

      requestRef.current = requestAnimationFrame(renderLoop);
      console.log("[GRAVITY] Gravity engine started successfully!");
    } catch (error) {
      console.error("[GRAVITY] Error starting gravity:", error);
      setIsGravityOn(false);
      cleanup();
    }
  };

  const toggleGravity = () => {
    if (isGravityOn) {
      // Clean reset using replace for no cache
      console.log("[GRAVITY] Resetting page...");
      window.location.reload();
    } else {
      startGravity();
    }
  };

  return { sceneRef, toggleGravity, isGravityOn };
}

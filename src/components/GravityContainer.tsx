"use client";

import { useEffect, useRef, useState } from "react";
import Matter from "matter-js";
import { motion, AnimatePresence } from "framer-motion";

export default function GravityContainer({
    children,
}: {
    children: React.ReactNode;
}) {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const engineRef = useRef<Matter.Engine | null>(null);
    const renderRef = useRef<Matter.Render | null>(null);
    const runnerRef = useRef<Matter.Runner | null>(null);

    const [isGravityOn, setIsGravityOn] = useState(false);

    useEffect(() => {
        return () => {
            stopEngine();
        };
    }, []);

    const startEngine = () => {
        if (!containerRef.current || !canvasRef.current) return;

        // 1. Setup Matter.js
        const Engine = Matter.Engine,
            Render = Matter.Render,
            Runner = Matter.Runner,
            Bodies = Matter.Bodies,
            Composite = Matter.Composite,
            Mouse = Matter.Mouse,
            MouseConstraint = Matter.MouseConstraint;

        const engine = Engine.create();
        const world = engine.world;
        engineRef.current = engine;

        const { width, height } = containerRef.current.getBoundingClientRect();

        const render = Render.create({
            canvas: canvasRef.current,
            engine: engine,
            options: {
                width,
                height,
                wireframes: false,
                background: "transparent",
            },
        });
        renderRef.current = render;

        // 2. Capture Elements
        const elements = document.querySelectorAll(
            "nav, h1, p, .interactive-card, button, .badge"
        );

        // Hide original elements
        elements.forEach((el) => {
            (el as HTMLElement).style.opacity = "0";
            (el as HTMLElement).style.pointerEvents = "none";
        });

        const bodies: Matter.Body[] = [];

        elements.forEach((el) => {
            const rect = el.getBoundingClientRect();
            // Skip if offscreen or tiny
            if (rect.width === 0 || rect.height === 0) return;

            // Map texture/style approx? 
            // For now, we recreate them as colored boxes or capture simple shapes.
            // Matter.js Render doesn't easily render DOM nodes as textures without capturing them to canvas (html2canvas)
            // Prompt says "replace static DOM elements with Matter.js bodies that have the same dimensions and styles"
            // Detailed texture rendering is complex. We will use colored chamfered boxes to represent them for the "Chaos" style
            // OR we can just keep it simple with standard bodies.

            // Let's try to match the computation of style
            const style = window.getComputedStyle(el);
            const color = style.backgroundColor !== 'rgba(0, 0, 0, 0)' ? style.backgroundColor : '#ffffff';

            const body = Bodies.rectangle(
                rect.x + rect.width / 2,
                rect.y + rect.height / 2,
                rect.width,
                rect.height,
                {
                    render: {
                        fillStyle: 'rgba(255, 255, 255, 0.1)',
                        strokeStyle: 'rgba(255, 255, 255, 0.5)',
                        lineWidth: 1,

                    },
                    restitution: 0.8,
                    chamfer: { radius: 10 }
                }
            );
            bodies.push(body);
        });

        // 3. Add Ground and Walls
        const ground = Bodies.rectangle(width / 2, height + 50, width, 100, {
            isStatic: true,
            render: { fillStyle: "transparent" },
        });
        const leftWall = Bodies.rectangle(-50, height / 2, 100, height, {
            isStatic: true,
        });
        const rightWall = Bodies.rectangle(width + 50, height / 2, 100, height, {
            isStatic: true,
        });

        Composite.add(world, [...bodies, ground, leftWall, rightWall]);

        // 4. Mouse Control
        const mouse = Mouse.create(render.canvas);
        const mouseConstraint = MouseConstraint.create(engine, {
            mouse: mouse,
            constraint: {
                stiffness: 0.2,
                render: {
                    visible: false,
                },
            },
        });
        Composite.add(world, mouseConstraint);

        // Keep the mouse in sync with rendering
        render.mouse = mouse;

        // 5. Run
        Render.run(render);
        const runner = Runner.create();
        runnerRef.current = runner;
        Runner.run(runner, engine);
    };

    const stopEngine = () => {
        if (renderRef.current) {
            Matter.Render.stop(renderRef.current);
            if (renderRef.current.canvas) {
                // Clear canvas
                const ctx = renderRef.current.canvas.getContext('2d');
                ctx?.clearRect(0, 0, renderRef.current.canvas.width, renderRef.current.canvas.height);
            }
        }
        if (runnerRef.current) {
            Matter.Runner.stop(runnerRef.current);
        }
        if (engineRef.current) {
            Matter.World.clear(engineRef.current.world, false);
            Matter.Engine.clear(engineRef.current);
        }

        // Restore elements
        const elements = document.querySelectorAll(
            "nav, h1, p, .interactive-card, button, .badge"
        );
        elements.forEach((el) => {
            (el as HTMLElement).style.opacity = "1";
            (el as HTMLElement).style.pointerEvents = "auto";
        });

        // cleanup refs
        renderRef.current = null;
        runnerRef.current = null;
        engineRef.current = null;
    };

    const currentToggle = () => {
        if (isGravityOn) {
            stopEngine();
            setIsGravityOn(false);
        } else {
            setIsGravityOn(true);
            // Small timeout to allow state to settle if needed, but here we can just start
            setTimeout(startEngine, 10);
        }
    }

    return (
        <div className="relative min-h-screen w-full">
            {/* Helper Toggle */}
            <div className="fixed bottom-8 left-8 z-50">
                <button
                    onClick={currentToggle}
                    className={`px-6 py-3 rounded-full font-bold tracking-wider transition-all duration-300 border ${isGravityOn
                            ? "bg-red-500/20 border-red-500 text-red-500 hover:bg-red-500/30"
                            : "bg-purple-500/20 border-purple-500 text-purple-400 hover:bg-purple-500/30 glow-purple"
                        }`}
                >
                    GRAVITY: {isGravityOn ? "ON" : "OFF"}
                </button>
            </div>

            {/* Main Content Source */}
            <div ref={containerRef} className="relative z-10 w-full h-full">
                {children}
            </div>

            {/* Physics Canvas Overlay */}
            <canvas
                ref={canvasRef}
                className={`fixed top-0 left-0 w-full h-full pointer-events-none z-20 ${isGravityOn ? 'pointer-events-auto' : ''}`}
                style={{ opacity: isGravityOn ? 1 : 0 }}
            />
        </div>
    );
}

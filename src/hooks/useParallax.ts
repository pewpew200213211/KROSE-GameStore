"use client";

import { useEffect, useState } from "react";

export function useParallax() {
    const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            setMousePosition({ x: e.clientX, y: e.clientY });
        };

        window.addEventListener("mousemove", handleMouseMove);
        return () => window.removeEventListener("mousemove", handleMouseMove);
    }, []);

    const getCardRotation = (cardRef: HTMLElement | null) => {
        if (!cardRef) return { rotateX: 0, rotateY: 0 };

        const rect = cardRef.getBoundingClientRect();
        const cardCenterX = rect.left + rect.width / 2;
        const cardCenterY = rect.top + rect.height / 2;

        // Calculate distance from card center to mouse
        const deltaX = mousePosition.x - cardCenterX;
        const deltaY = mousePosition.y - cardCenterY;

        // Convert to rotation (max 10 degrees)
        const rotateY = (deltaX / (rect.width / 2)) * 10;
        const rotateX = -(deltaY / (rect.height / 2)) * 10;

        return { rotateX, rotateY };
    };

    return { mousePosition, getCardRotation };
}

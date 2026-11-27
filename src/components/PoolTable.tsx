'use client';

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Ball, CUSHION_WIDTH, getTableDimensions, getDZoneBounds, getKitchenBounds, GameType } from '@/lib/physics';

interface PoolTableProps {
    balls: Ball[];
    onShoot: (angle: number, power: number) => void;
    onPowerChange?: (power: number) => void;
    canShoot: boolean;
    currentPlayer: 1 | 2;
    isMyTurn: boolean;
    spin?: { x: number; y: number };
    power?: number;
    gameType?: GameType;
    ballInHand?: 'full' | 'd-zone' | 'kitchen' | null;
    onPlaceCueBall?: (x: number, y: number) => boolean;
    validTargetBalls?: number[];
}

export default function PoolTable({
    balls,
    onShoot,
    onPowerChange,
    canShoot,
    currentPlayer,
    isMyTurn,
    spin,
    power: externalPower,
    gameType = 'eight-ball',
    ballInHand,
    onPlaceCueBall,
    validTargetBalls = []
}: PoolTableProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [aimAngle, setAimAngle] = useState(0);
    const [isDragging, setIsDragging] = useState(false);
    const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
    const [power, setPower] = useState(0);
    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

    // Get dynamic table dimensions based on game type
    const tableDims = getTableDimensions(gameType);
    const tableWidth = tableDims.width;
    const tableHeight = tableDims.height;
    const ballRadius = tableDims.ballRadius;
    const pocketRadius = tableDims.pocketRadius;
    const cushionWidth = tableDims.cushionWidth;

    const offsetX = cushionWidth;
    const offsetY = cushionWidth;

    const getCueBall = useCallback(() => {
        return balls.find(b => b.type === 'cue' && !b.pocketed);
    }, [balls]);

    const drawTable = useCallback((ctx: CanvasRenderingContext2D) => {
        const totalWidth = tableWidth + cushionWidth * 2;
        const totalHeight = tableHeight + cushionWidth * 2;

        // Outer frame (wood)
        const woodGradient = ctx.createLinearGradient(0, 0, totalWidth, totalHeight);
        woodGradient.addColorStop(0, '#8B4513');
        woodGradient.addColorStop(0.3, '#A0522D');
        woodGradient.addColorStop(0.5, '#CD853F');
        woodGradient.addColorStop(0.7, '#A0522D');
        woodGradient.addColorStop(1, '#8B4513');

        ctx.fillStyle = woodGradient;
        ctx.fillRect(0, 0, totalWidth, totalHeight);

        // Inner cushions
        ctx.fillStyle = '#2E8B57';
        ctx.fillRect(cushionWidth - 5, cushionWidth - 5, tableWidth + 10, tableHeight + 10);

        // Table felt
        const feltGradient = ctx.createRadialGradient(
            totalWidth / 2, totalHeight / 2, 0,
            totalWidth / 2, totalHeight / 2, tableWidth / 2
        );
        feltGradient.addColorStop(0, '#228B22');
        feltGradient.addColorStop(1, '#006400');

        ctx.fillStyle = feltGradient;
        ctx.fillRect(cushionWidth, cushionWidth, tableWidth, tableHeight);

        // Draw D-zone for snooker
        if (gameType === 'snooker') {
            const dZone = getDZoneBounds(gameType);

            // Draw baulk line
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(dZone.baulkLineX + offsetX, offsetY);
            ctx.lineTo(dZone.baulkLineX + offsetX, tableHeight + offsetY);
            ctx.stroke();

            // Draw D semicircle
            ctx.beginPath();
            ctx.arc(
                dZone.baulkLineX + offsetX,
                dZone.centerY + offsetY,
                dZone.radius,
                Math.PI / 2,    // Start from bottom
                -Math.PI / 2,   // End at top (arc goes left)
                false
            );
            ctx.stroke();

            // Highlight D-zone when placing ball
            if (ballInHand === 'd-zone') {
                ctx.fillStyle = 'rgba(255, 255, 100, 0.2)';
                ctx.beginPath();
                ctx.arc(
                    dZone.baulkLineX + offsetX,
                    dZone.centerY + offsetY,
                    dZone.radius,
                    Math.PI / 2,
                    -Math.PI / 2,
                    false
                );
                ctx.lineTo(offsetX, dZone.centerY - dZone.radius + offsetY);
                ctx.lineTo(offsetX, dZone.centerY + dZone.radius + offsetY);
                ctx.closePath();
                ctx.fill();
            }
        }

        // Draw Head String/Kitchen for 8-ball/9-ball if in kitchen mode
        if ((gameType === 'eight-ball' || gameType === 'nine-ball') && ballInHand === 'kitchen') {
            const kitchen = getKitchenBounds(gameType);

            // Draw head string line
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(kitchen.headStringX + offsetX, offsetY);
            ctx.lineTo(kitchen.headStringX + offsetX, tableHeight + offsetY);
            ctx.stroke();

            // Highlight kitchen area
            ctx.fillStyle = 'rgba(255, 255, 100, 0.1)';
            ctx.fillRect(offsetX, offsetY, kitchen.headStringX, tableHeight);
        }

        // Dynamic pocket positions based on table size
        const pockets = [
            { x: 0, y: 0 },
            { x: tableWidth / 2, y: 0 },
            { x: tableWidth, y: 0 },
            { x: 0, y: tableHeight },
            { x: tableWidth / 2, y: tableHeight },
            { x: tableWidth, y: tableHeight },
        ];

        // Draw pocket holes
        pockets.forEach((pocket, index) => {
            // Main pocket hole (dark center)
            ctx.fillStyle = '#000000';
            ctx.beginPath();
            ctx.arc(
                pocket.x + offsetX,
                pocket.y + offsetY,
                pocketRadius,
                0,
                Math.PI * 2
            );
            ctx.fill();

            // Pocket rim (subtle border)
            ctx.strokeStyle = '#1a1a1a';
            ctx.lineWidth = 2;
            ctx.stroke();

            // Draw jaw points (the rounded corners of pocket)
            const isSidePocket = index === 1 || index === 4;
            const isTop = pocket.y === 0;
            const isLeft = pocket.x === 0;
            const jawRadius = 2;
            const jawOffset = pocketRadius + jawRadius * 0.5;

            let jaws: { x: number; y: number }[];
            if (isSidePocket) {
                jaws = [
                    { x: pocket.x - jawOffset, y: pocket.y + (isTop ? 1 : -1) },
                    { x: pocket.x + jawOffset, y: pocket.y + (isTop ? 1 : -1) }
                ];
            } else {
                const xDir = isLeft ? 1 : -1;
                const yDir = isTop ? 1 : -1;
                jaws = [
                    { x: pocket.x + xDir * 1, y: pocket.y + jawOffset * yDir },
                    { x: pocket.x + jawOffset * xDir, y: pocket.y + yDir * 1 }
                ];
            }

            ctx.fillStyle = '#2a2a2a';
            jaws.forEach(jaw => {
                ctx.beginPath();
                ctx.arc(
                    jaw.x + offsetX,
                    jaw.y + offsetY,
                    jawRadius,
                    0,
                    Math.PI * 2
                );
                ctx.fill();
                ctx.strokeStyle = '#3a3a3a';
                ctx.lineWidth = 1;
                ctx.stroke();
            });
        });

        // Diamond markers on the rails
        ctx.fillStyle = '#ffffff';
        // Long rails: 4 markers between corner and middle pockets (avoid middle pocket at 0.5)
        const longRailPositions = [0.125, 0.375, 0.625, 0.875];
        // Short rails: 2 markers at 1/3 and 2/3 positions
        const shortRailPositions = [1 / 3, 2 / 3];

        // Top and bottom rails (long rails)
        longRailPositions.forEach(pos => {
            // Top
            ctx.beginPath();
            ctx.arc(offsetX + tableWidth * pos, cushionWidth / 2, 4, 0, Math.PI * 2);
            ctx.fill();
            // Bottom
            ctx.beginPath();
            ctx.arc(offsetX + tableWidth * pos, tableHeight + cushionWidth * 1.5, 4, 0, Math.PI * 2);
            ctx.fill();
        });

        // Left and right rails (short rails)
        shortRailPositions.forEach(pos => {
            // Left
            ctx.beginPath();
            ctx.arc(cushionWidth / 2, offsetY + tableHeight * pos, 4, 0, Math.PI * 2);
            ctx.fill();
            // Right
            ctx.beginPath();
            ctx.arc(tableWidth + cushionWidth * 1.5, offsetY + tableHeight * pos, 4, 0, Math.PI * 2);
            ctx.fill();
        });
    }, [tableWidth, tableHeight, cushionWidth, pocketRadius, offsetX, offsetY, gameType, ballInHand]);

    const drawBall = useCallback((ctx: CanvasRenderingContext2D, ball: Ball) => {
        if (ball.pocketed) return;

        const x = ball.x + offsetX;
        const y = ball.y + offsetY;

        // Ball shadow
        ctx.beginPath();
        ctx.arc(x + 2, y + 2, ballRadius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.fill();

        // Ball body
        const gradient = ctx.createRadialGradient(
            x - ballRadius / 3, y - ballRadius / 3, 0,
            x, y, ballRadius
        );

        if (ball.type === 'cue') {
            gradient.addColorStop(0, '#ffffff');
            gradient.addColorStop(0.8, '#e0e0e0');
            gradient.addColorStop(1, '#b0b0b0');
        } else if (ball.type === 'stripe') {
            gradient.addColorStop(0, '#ffffff');
            gradient.addColorStop(0.3, '#ffffff');
            gradient.addColorStop(0.31, ball.color);
            gradient.addColorStop(0.69, ball.color);
            gradient.addColorStop(0.7, '#ffffff');
            gradient.addColorStop(1, '#e0e0e0');
        } else {
            gradient.addColorStop(0, lightenColor(ball.color, 40));
            gradient.addColorStop(0.8, ball.color);
            gradient.addColorStop(1, darkenColor(ball.color, 30));
        }

        ctx.beginPath();
        ctx.arc(x, y, ballRadius, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();

        // Ball number
        if (ball.type !== 'cue' && ball.id > 0 && ball.id <= 15) {
            ctx.fillStyle = ball.type === 'stripe' ? '#ffffff' : '#ffffff';
            ctx.beginPath();
            ctx.arc(x, y, ballRadius * 0.45, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#000000';
            ctx.font = `bold ${ballRadius * 0.7}px Arial`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(ball.id.toString(), x, y + 1);
        }

        // Highlight
        ctx.beginPath();
        ctx.arc(x - ballRadius / 3, y - ballRadius / 3, ballRadius / 4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.fill();
    }, [offsetX, offsetY, ballRadius]);

    // Find the first ball that would be hit along the aim line
    const findFirstHitBall = useCallback((cueBall: Ball, angle: number): { ball: Ball; hitX: number; hitY: number; distance: number } | null => {
        const dirX = Math.cos(angle);
        const dirY = Math.sin(angle);
        const maxDist = Math.max(tableWidth, tableHeight) * 2;

        let closestHit: { ball: Ball; hitX: number; hitY: number; distance: number } | null = null;

        for (const ball of balls) {
            if (ball.pocketed || ball.type === 'cue') continue;

            // Vector from cue ball to target ball
            const cx = ball.x - cueBall.x;
            const cy = ball.y - cueBall.y;

            // Project onto aim direction
            const proj = cx * dirX + cy * dirY;
            if (proj <= 0) continue; // Ball is behind

            // Perpendicular distance from aim line to ball center
            const perpDist = Math.abs(cx * dirY - cy * dirX);

            // Collision occurs if perpendicular distance < sum of radii
            const collisionDist = ballRadius * 2;
            if (perpDist >= collisionDist) continue;

            // Calculate exact hit point
            const hitDist = proj - Math.sqrt(collisionDist * collisionDist - perpDist * perpDist);
            if (hitDist <= 0) continue;

            const hitX = cueBall.x + dirX * hitDist;
            const hitY = cueBall.y + dirY * hitDist;

            if (!closestHit || hitDist < closestHit.distance) {
                closestHit = { ball, hitX, hitY, distance: hitDist };
            }
        }

        return closestHit;
    }, [balls, tableWidth, tableHeight, ballRadius]);

    const drawCue = useCallback((ctx: CanvasRenderingContext2D) => {
        if (!canShoot || !isMyTurn) return;

        const cueBall = getCueBall();
        if (!cueBall) return;

        const x = cueBall.x + offsetX;
        const y = cueBall.y + offsetY;

        // Apply squirt effect from spin (same as physics.ts)
        const squirt = spin ? -spin.x * 0.05 : 0;
        const effectiveAngle = aimAngle + squirt;

        // Find first ball that would be hit with squirt-adjusted angle
        const hitResult = findFirstHitBall(cueBall, effectiveAngle);

        // Calculate trajectory length based on power
        const currentPower = externalPower ?? power;
        const baseDistance = hitResult ? hitResult.distance : 200;
        const trajectoryLength = baseDistance * (0.5 + currentPower * 0.5);

        // Aim line - draw to hit point or max distance
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(
            x + Math.cos(effectiveAngle) * trajectoryLength,
            y + Math.sin(effectiveAngle) * trajectoryLength
        );
        ctx.stroke();
        ctx.setLineDash([]);

        // Draw trajectory preview for hit ball
        if (hitResult) {
            const hitBall = hitResult.ball;
            const hitX = hitResult.hitX + offsetX;
            const hitY = hitResult.hitY + offsetY;

            // Draw ghost cue ball at hit position
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(hitX, hitY, ballRadius, 0, Math.PI * 2);
            ctx.stroke();

            // Calculate target ball's predicted direction after hit
            // The collision normal must match physics.ts exactly
            const targetBallX = hitBall.x + offsetX;
            const targetBallY = hitBall.y + offsetY;

            // Collision normal: vector from cue ball center to target ball center
            // At collision time in physics.ts, balls are touching at BALL_RADIUS * 2 distance
            // Use the target ball position minus hit position (cue ball at collision)
            const dx = hitBall.x - hitResult.hitX;
            const dy = hitBall.y - hitResult.hitY;
            // Normalize using BALL_RADIUS * 2 which is the collision distance
            const collisionDist = ballRadius * 2;
            const nx = dx / collisionDist;
            const ny = dy / collisionDist;

            // Calculate cue ball velocity at impact
            const cueBall = getCueBall();
            const currentPower = externalPower ?? power;
            const velocity = currentPower * 25; // Same as shootBall in physics.ts
            const squirt = spin ? -spin.x * 0.05 : 0;
            const shotAngle = aimAngle + squirt;
            const cueVx = Math.cos(shotAngle) * velocity;
            const cueVy = Math.sin(shotAngle) * velocity;

            // Target ball velocity is 0 before collision
            // Relative velocity (physics.ts line 364-366)
            const dvx = cueVx - 0;
            const dvy = cueVy - 0;
            const dvn = dvx * nx + dvy * ny;

            // Apply impulse to target ball (physics.ts line 380-383)
            // RESTITUTION = 0.9
            const RESTITUTION = 0.9;
            const impulse = dvn * RESTITUTION;
            const spinThrow = (spin?.x || 0) * 0.12;

            // Target ball velocity after collision
            let targetVx = impulse * nx + spinThrow * ny;
            let targetVy = impulse * ny - spinThrow * nx;

            // Normalize for direction
            const targetSpeed = Math.sqrt(targetVx * targetVx + targetVy * targetVy);
            const normX = targetVx / targetSpeed;
            const normY = targetVy / targetSpeed;

            // Draw predicted trajectory of target ball
            const trajectoryLength = 80;
            ctx.strokeStyle = 'rgba(255, 200, 0, 0.7)';
            ctx.lineWidth = 2;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(targetBallX, targetBallY);
            ctx.lineTo(
                targetBallX + normX * trajectoryLength,
                targetBallY + normY * trajectoryLength
            );
            ctx.stroke();
            ctx.setLineDash([]);

            // Draw arrow head
            const arrowSize = 8;
            const arrowX = targetBallX + normX * trajectoryLength;
            const arrowY = targetBallY + normY * trajectoryLength;
            const arrowAngle = Math.atan2(normY, normX);

            ctx.fillStyle = 'rgba(255, 200, 0, 0.8)';
            ctx.beginPath();
            ctx.moveTo(arrowX, arrowY);
            ctx.lineTo(
                arrowX - arrowSize * Math.cos(arrowAngle - Math.PI / 6),
                arrowY - arrowSize * Math.sin(arrowAngle - Math.PI / 6)
            );
            ctx.lineTo(
                arrowX - arrowSize * Math.cos(arrowAngle + Math.PI / 6),
                arrowY - arrowSize * Math.sin(arrowAngle + Math.PI / 6)
            );
            ctx.closePath();
            ctx.fill();

            // Highlight the target ball
            const isValidTarget = validTargetBalls.includes(hitBall.id);

            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(targetBallX, targetBallY, ballRadius + 3, 0, Math.PI * 2);

            if (isValidTarget) {
                // Normal yellow highlight
                ctx.strokeStyle = 'rgba(255, 200, 0, 0.5)';
                ctx.setLineDash([]);
            } else {
                // Warning red dashed highlight
                ctx.strokeStyle = 'rgba(255, 0, 0, 0.8)';
                ctx.setLineDash([5, 5]);
            }

            ctx.stroke();
            ctx.setLineDash([]); // Reset dash
        }

        // Cue stick
        const cueLength = 250;
        const cueOffset = ballRadius + 10 + power * 50;

        const cueStartX = x - Math.cos(aimAngle) * cueOffset;
        const cueStartY = y - Math.sin(aimAngle) * cueOffset;
        const cueEndX = cueStartX - Math.cos(aimAngle) * cueLength;
        const cueEndY = cueStartY - Math.sin(aimAngle) * cueLength;

        // Cue shadow
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(cueStartX + 3, cueStartY + 3);
        ctx.lineTo(cueEndX + 3, cueEndY + 3);
        ctx.stroke();

        // Cue body
        const cueGradient = ctx.createLinearGradient(cueStartX, cueStartY, cueEndX, cueEndY);
        cueGradient.addColorStop(0, '#ffe4b5');
        cueGradient.addColorStop(0.1, '#deb887');
        cueGradient.addColorStop(0.3, '#8b4513');
        cueGradient.addColorStop(1, '#654321');

        ctx.strokeStyle = cueGradient;
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cueStartX, cueStartY);
        ctx.lineTo(cueEndX, cueEndY);
        ctx.stroke();

        // Cue tip
        ctx.fillStyle = '#4169e1';
        ctx.beginPath();
        ctx.arc(cueStartX, cueStartY, 4, 0, Math.PI * 2);
        ctx.fill();
    }, [canShoot, isMyTurn, getCueBall, aimAngle, power, offsetX, offsetY, findFirstHitBall, spin, externalPower, validTargetBalls, ballRadius]);

    // Check if cue ball placement is valid
    const checkPlacementValid = useCallback((x: number, y: number) => {
        // Check bounds
        if (x < ballRadius || x > tableWidth - ballRadius ||
            y < ballRadius || y > tableHeight - ballRadius) {
            return false;
        }

        // Check D-Zone for snooker
        if (ballInHand === 'd-zone') {
            const dZone = getDZoneBounds(gameType);
            if (!dZone.isInDZone(x, y)) return false;
        }

        // Check collision with other balls
        const hasCollision = balls.some(b => {
            if (b.type === 'cue' || b.pocketed) return false;
            const dx = b.x - x;
            const dy = b.y - y;
            return Math.sqrt(dx * dx + dy * dy) < ballRadius * 2;
        });

        return !hasCollision;
    }, [balls, tableWidth, tableHeight, ballInHand, gameType, ballRadius]);

    const drawBallInHandPreview = useCallback((ctx: CanvasRenderingContext2D, x: number, y: number) => {
        const isValid = checkPlacementValid(x, y);
        const drawX = x + offsetX;
        const drawY = y + offsetY;

        // Draw ghost ball
        ctx.beginPath();
        ctx.arc(drawX, drawY, ballRadius, 0, Math.PI * 2);
        ctx.fillStyle = isValid ? 'rgba(255, 255, 255, 0.5)' : 'rgba(255, 0, 0, 0.5)';
        ctx.fill();

        ctx.strokeStyle = isValid ? 'rgba(255, 255, 255, 0.8)' : 'rgba(255, 0, 0, 0.8)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        // If invalid due to collision, highlight conflicting balls?
        // (Optional enhancement, skipping for simplicity)
    }, [checkPlacementValid, offsetX, offsetY, ballRadius]);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Clear
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Draw table
        drawTable(ctx);

        // Draw balls
        balls.forEach(ball => drawBall(ctx, ball));

        // Draw cue
        drawCue(ctx);

        // Draw ball-in-hand preview
        if (ballInHand && mousePos.x !== 0) {
            drawBallInHandPreview(ctx, mousePos.x, mousePos.y);
        }

    }, [balls, aimAngle, power, canShoot, isMyTurn, drawTable, drawBall, drawCue, ballInHand, mousePos, drawBallInHandPreview]);

    const getCanvasCoords = (clientX: number, clientY: number) => {
        const canvas = canvasRef.current;
        if (!canvas) return null;

        const rect = canvas.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return null;

        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        return {
            canvasX: (clientX - rect.left) * scaleX,
            canvasY: (clientY - rect.top) * scaleY,
        };
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
        const coords = getCanvasCoords(e.clientX, e.clientY);
        if (!coords) return;

        const x = coords.canvasX - offsetX;
        const y = coords.canvasY - offsetY;

        setMousePos({ x, y });

        if (!canShoot || !isMyTurn) return;

        const cueBall = getCueBall();
        if (!cueBall) return;

        const ballX = cueBall.x;
        const ballY = cueBall.y;

        if (isDragging) {
            const dx = coords.canvasX - dragStart.x;
            const dy = coords.canvasY - dragStart.y;
            const dragDist = Math.sqrt(dx * dx + dy * dy);
            const newPower = Math.min(1, dragDist / 100);
            setPower(newPower);
            onPowerChange?.(newPower);
        } else {
            setAimAngle(Math.atan2(y - ballY, x - ballX));
        }
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
        // Ignore right-click
        if (e.button === 2) return;

        const coords = getCanvasCoords(e.clientX, e.clientY);
        if (!coords) return;

        const clickX = coords.canvasX - offsetX;
        const clickY = coords.canvasY - offsetY;

        // Handle ball-in-hand placement
        if (ballInHand && onPlaceCueBall && isMyTurn) {
            const placed = onPlaceCueBall(clickX, clickY);
            if (placed) {
                return; // Ball placed successfully
            }
            // If placement failed (invalid position), don't do anything
            return;
        }

        if (!canShoot || !isMyTurn) return;

        // If power is pre-set via PowerBar, shoot immediately on click
        if (externalPower && externalPower > 0.1) {
            onShoot(aimAngle, externalPower);
            return;
        }

        setIsDragging(true);
        setDragStart({ x: coords.canvasX, y: coords.canvasY });
        setPower(0);
    };

    const handlePointerUp = () => {
        if (isDragging && power > 0.1 && canShoot && isMyTurn) {
            onShoot(aimAngle, power);
        }
        setIsDragging(false);
        setPower(0);
        onPowerChange?.(0);
    };

    const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
        e.preventDefault();
        e.stopPropagation();
        // Cancel shot when right-clicking during drag
        if (isDragging) {
            setIsDragging(false);
            setPower(0);
            onPowerChange?.(0);
        }
    };

    // Separate pointer leave handler - only cancel drag, don't reset power or trigger shot
    const handlePointerLeave = () => {
        if (isDragging) {
            // Cancel the drag but preserve the power setting from PowerBar
            setIsDragging(false);
            // Don't call onShoot or reset power - user can re-enter and continue
        }
    };

    const handleWheel = useCallback((e: WheelEvent) => {
        if (!canShoot || !isMyTurn || isDragging) return;
        e.preventDefault(); // This works because we use { passive: false }

        // Scroll up = more power, scroll down = less power
        const delta = e.deltaY < 0 ? 0.05 : -0.05;
        const currentPower = externalPower ?? power;
        const newPower = Math.max(0, Math.min(1, currentPower + delta));

        setPower(newPower);
        onPowerChange?.(newPower);
    }, [canShoot, isMyTurn, isDragging, externalPower, power, onPowerChange]);

    // Use native event listener with passive: false to properly prevent page scrolling
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        canvas.addEventListener('wheel', handleWheel, { passive: false });
        return () => canvas.removeEventListener('wheel', handleWheel);
    }, [handleWheel]);

    return (
        <div className="relative max-w-full">
            <canvas
                ref={canvasRef}
                width={tableWidth + cushionWidth * 2}
                height={tableHeight + cushionWidth * 2}
                onPointerMove={handlePointerMove}
                onPointerDown={handlePointerDown}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerLeave}
                onContextMenu={handleContextMenu}

                style={{ cursor: ballInHand ? 'pointer' : (canShoot && isMyTurn ? 'crosshair' : 'default') }}
                className="block max-w-full h-auto rounded-lg shadow-2xl touch-none"
            />
            {!canShoot && !ballInHand && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/20 rounded-lg">
                    <span className="text-white text-lg font-semibold animate-pulse">等待球停止...</span>
                </div>
            )}
            {ballInHand && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="bg-yellow-500/90 text-black px-4 py-2 rounded-lg font-semibold shadow-lg">
                        {ballInHand === 'd-zone' ? '点击D区内放置白球' :
                            ballInHand === 'kitchen' ? '点击开球区(线后)放置白球' : '点击球台任意位置放置白球'}
                    </div>
                </div>
            )}
        </div>
    );
}

function lightenColor(color: string, percent: number): string {
    const num = parseInt(color.replace('#', ''), 16);
    const amt = Math.round(2.55 * percent);
    const R = Math.min(255, (num >> 16) + amt);
    const G = Math.min(255, ((num >> 8) & 0x00FF) + amt);
    const B = Math.min(255, (num & 0x0000FF) + amt);
    return `#${(0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1)}`;
}

function darkenColor(color: string, percent: number): string {
    const num = parseInt(color.replace('#', ''), 16);
    const amt = Math.round(2.55 * percent);
    const R = Math.max(0, (num >> 16) - amt);
    const G = Math.max(0, ((num >> 8) & 0x00FF) - amt);
    const B = Math.max(0, (num & 0x0000FF) - amt);
    return `#${(0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1)}`;
}

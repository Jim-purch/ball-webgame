import { BallState, GameState } from './supabase';

// Game type for table dimensions
export type GameType = 'eight-ball' | 'nine-ball' | 'snooker';

// Table dimensions by game type (in pixels)
export interface TableDimensions {
    width: number;
    height: number;
    ballRadius: number;
    pocketRadius: number;
    cushionWidth: number;
}

export function getTableDimensions(gameType: GameType): TableDimensions {
    switch (gameType) {
        case 'snooker':
            // Snooker table is 12ft x 6ft, proportionally larger with smaller balls
            return {
                width: 960,
                height: 480,
                ballRadius: 10,
                pocketRadius: 18,
                cushionWidth: 30,
            };
        default:
            // 8-ball and 9-ball use standard 9ft x 4.5ft table
            return {
                width: 800,
                height: 400,
                ballRadius: 12,
                pocketRadius: 20,
                cushionWidth: 30,
            };
    }
}

// Default dimensions (for backward compatibility)
export const TABLE_WIDTH = 800;
export const TABLE_HEIGHT = 400;
export const BALL_RADIUS = 12;
export const POCKET_RADIUS = 20;
export const CUSHION_WIDTH = 30;

// Snooker D-Zone constants (for cue ball placement after fouls)
// D-zone is a semicircle at the baulk line end of the table
export function getDZoneBounds(gameType: GameType) {
    const dims = getTableDimensions(gameType);
    // Baulk line is at ~20% of table length from left
    const baulkLineX = dims.width * 0.2;
    // D-zone radius is about 18% of table height (matches ball positions)
    const dZoneRadius = dims.height * 0.18;
    // D-zone center is on the baulk line, centered vertically
    const dZoneCenterY = dims.height / 2;

    return {
        baulkLineX,
        centerY: dZoneCenterY,
        radius: dZoneRadius,
        // Check if a point is within the D-zone
        isInDZone: (x: number, y: number) => {
            // Must be behind baulk line (left side)
            if (x > baulkLineX) return false;
            // Must be within the semicircle
            const dx = x - baulkLineX;
            const dy = y - dZoneCenterY;
            return (dx * dx + dy * dy) <= (dZoneRadius * dZoneRadius);
        }
    };
}

export function getKitchenBounds(gameType: GameType) {
    const dims = getTableDimensions(gameType);
    // Head string is typically at the second diamond (1/4 of table length)
    // For 8-ball/9-ball standard tables
    const headStringX = dims.width * 0.25;

    return {
        headStringX,
        // Check if a point is within the kitchen (behind head string)
        isInKitchen: (x: number, y: number) => {
            return x <= headStringX;
        }
    };
}

// Physics constants
const FRICTION = 0.985;
const MIN_VELOCITY = 0.1;
const RESTITUTION = 0.9;

// Pocket positions (relative to table surface)
export const POCKETS = [
    { x: 0, y: 0 },
    { x: TABLE_WIDTH / 2, y: 0 },
    { x: TABLE_WIDTH, y: 0 },
    { x: 0, y: TABLE_HEIGHT },
    { x: TABLE_WIDTH / 2, y: TABLE_HEIGHT },
    { x: TABLE_WIDTH, y: TABLE_HEIGHT },
];

// Get pockets for specific game type
export function getPockets(gameType: GameType) {
    const dims = getTableDimensions(gameType);
    return [
        { x: 0, y: 0 },
        { x: dims.width / 2, y: 0 },
        { x: dims.width, y: 0 },
        { x: 0, y: dims.height },
        { x: dims.width / 2, y: dims.height },
        { x: dims.width, y: dims.height },
    ];
}

// Pocket jaw/corner configuration for realistic ball interactions
export const POCKET_JAW_RADIUS = 2; // Very small: minimal jaw collision
export const POCKET_CUT_DEPTH = 1; // Minimal: jaws at edge of pocket

// Calculate jaw points for each pocket (rounded corner positions)
// Each pocket has two jaw points where balls can realistically bounce
export const POCKET_JAWS = POCKETS.map((pocket, index) => {
    const isSidePocket = index === 1 || index === 4; // Middle pockets
    const isTop = pocket.y === 0;
    const isLeft = pocket.x === 0;
    const isRight = pocket.x === TABLE_WIDTH;

    // Jaw offset from pocket center - push jaws further out
    const jawOffset = POCKET_RADIUS + POCKET_JAW_RADIUS * 0.5;

    if (isSidePocket) {
        // Side pockets have jaws on left and right
        return [
            { x: pocket.x - jawOffset, y: pocket.y + (isTop ? POCKET_CUT_DEPTH : -POCKET_CUT_DEPTH) },
            { x: pocket.x + jawOffset, y: pocket.y + (isTop ? POCKET_CUT_DEPTH : -POCKET_CUT_DEPTH) }
        ];
    } else {
        // Corner pockets have jaws at 45-degree angles
        const xDir = isLeft ? 1 : -1;
        const yDir = isTop ? 1 : -1;
        return [
            { x: pocket.x + xDir * POCKET_CUT_DEPTH, y: pocket.y + jawOffset * yDir },
            { x: pocket.x + jawOffset * xDir, y: pocket.y + yDir * POCKET_CUT_DEPTH }
        ];
    }
});

export type Ball = {
    id: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    pocketed: boolean;
    type: BallState['type'];
    color: string;
    value?: number;
    // Spin properties (normalized -1 to 1)
    spinX?: number; // Left/right English
    spinY?: number; // Top/bottom spin (follow/draw)
};

export type Spin = {
    x: number; // -1 (left) to 1 (right)
    y: number; // -1 (draw/backspin) to 1 (follow/topspin)
};

export type PhysicsResult = {
    balls: Ball[];
    pocketedBalls: Ball[];
    collisions: { cueBall: Ball | null; firstHitBall: Ball | null };
    railContact: boolean;
};

export function createEightBallBalls(): Ball[] {
    const balls: Ball[] = [];

    // Cue ball
    balls.push({
        id: 0,
        x: TABLE_WIDTH * 0.25,
        y: TABLE_HEIGHT / 2,
        vx: 0,
        vy: 0,
        pocketed: false,
        type: 'cue',
        color: '#ffffff',
    });

    // Rack position (triangle formation)
    const startX = TABLE_WIDTH * 0.7;
    const startY = TABLE_HEIGHT / 2;
    const spacing = BALL_RADIUS * 2.1;

    const ballColors = [
        { id: 1, type: 'solid' as const, color: '#FFD700' }, // Yellow
        { id: 2, type: 'solid' as const, color: '#0000FF' }, // Blue
        { id: 3, type: 'solid' as const, color: '#FF0000' }, // Red
        { id: 4, type: 'solid' as const, color: '#800080' }, // Purple
        { id: 5, type: 'solid' as const, color: '#FFA500' }, // Orange
        { id: 6, type: 'solid' as const, color: '#006400' }, // Green
        { id: 7, type: 'solid' as const, color: '#8B0000' }, // Maroon
        { id: 8, type: 'eight' as const, color: '#000000' }, // Black
        { id: 9, type: 'stripe' as const, color: '#FFD700' },
        { id: 10, type: 'stripe' as const, color: '#0000FF' },
        { id: 11, type: 'stripe' as const, color: '#FF0000' },
        { id: 12, type: 'stripe' as const, color: '#800080' },
        { id: 13, type: 'stripe' as const, color: '#FFA500' },
        { id: 14, type: 'stripe' as const, color: '#006400' },
        { id: 15, type: 'stripe' as const, color: '#8B0000' },
    ];

    // Triangle rack order (8-ball in center)
    const rackOrder = [0, 1, 2, 7, 3, 4, 8, 5, 6, 9, 10, 11, 12, 13, 14];
    let ballIndex = 0;

    for (let row = 0; row < 5; row++) {
        for (let col = 0; col <= row; col++) {
            const x = startX + row * spacing * Math.cos(Math.PI / 6);
            const y = startY + (col - row / 2) * spacing;
            const ballData = ballColors[rackOrder[ballIndex]];

            balls.push({
                id: ballData.id,
                x,
                y,
                vx: 0,
                vy: 0,
                pocketed: false,
                type: ballData.type,
                color: ballData.color,
            });

            ballIndex++;
        }
    }

    return balls;
}

export function createNineBallBalls(): Ball[] {
    const balls: Ball[] = [];

    // Cue ball
    balls.push({
        id: 0,
        x: TABLE_WIDTH * 0.25,
        y: TABLE_HEIGHT / 2,
        vx: 0,
        vy: 0,
        pocketed: false,
        type: 'cue',
        color: '#ffffff',
    });

    const startX = TABLE_WIDTH * 0.7;
    const startY = TABLE_HEIGHT / 2;
    const spacing = BALL_RADIUS * 2.1;

    const ballColors = [
        { id: 1, color: '#FFD700' },
        { id: 2, color: '#0000FF' },
        { id: 3, color: '#FF0000' },
        { id: 4, color: '#800080' },
        { id: 5, color: '#FFA500' },
        { id: 6, color: '#006400' },
        { id: 7, color: '#8B0000' },
        { id: 8, color: '#000000' },
        { id: 9, color: '#FFD700' },
    ];

    // Diamond rack for 9-ball
    const positions = [
        { row: 0, col: 0 }, // 1 ball at front
        { row: 1, col: -0.5 }, { row: 1, col: 0.5 },
        { row: 2, col: -1 }, { row: 2, col: 0 }, { row: 2, col: 1 }, // 9 in center
        { row: 3, col: -0.5 }, { row: 3, col: 0.5 },
        { row: 4, col: 0 },
    ];

    positions.forEach((pos, index) => {
        if (index >= ballColors.length) return;
        const x = startX + pos.row * spacing * Math.cos(Math.PI / 6);
        const y = startY + pos.col * spacing;

        balls.push({
            id: ballColors[index].id,
            x,
            y,
            vx: 0,
            vy: 0,
            pocketed: false,
            type: index === 4 ? 'eight' : 'solid', // 9-ball treated specially
            color: ballColors[index].color,
            value: ballColors[index].id,
        });
    });

    return balls;
}

export function createSnookerBalls(): Ball[] {
    const balls: Ball[] = [];

    // Get snooker-specific table dimensions
    const dims = getTableDimensions('snooker');
    const tableWidth = dims.width;
    const tableHeight = dims.height;
    const ballRadius = dims.ballRadius;

    // Cue ball (will be placed by player in D-zone)
    balls.push({
        id: 0,
        x: -100, // Off-table until placed
        y: -100,
        vx: 0,
        vy: 0,
        pocketed: false,
        type: 'cue',
        color: '#ffffff',
    });

    // Color balls on their spots (proportional to table size)
    // Baulk line is at 20% from left (bottom cushion in standard orientation)
    // D zone radius is about 18% of table height
    const baulkLineX = tableWidth * 0.2;
    const dZoneRadius = tableHeight * 0.18;

    // Official snooker ball positions:
    // - Brown: CENTER of baulk line (middle of D)
    // - Yellow: RIGHT corner of D (higher Y in our coords)
    // - Green: LEFT corner of D (lower Y in our coords)
    // Note: All three baulk balls are ON the baulk line, at D intersection points
    const colorBalls = [
        // Brown - center of baulk line
        { id: 1, x: baulkLineX, y: tableHeight / 2, color: '#8B4513', value: 4 },
        // Yellow - right side of D on baulk line
        { id: 2, x: baulkLineX, y: tableHeight / 2 + dZoneRadius, color: '#FFD700', value: 2 },
        // Green - left side of D on baulk line
        { id: 3, x: baulkLineX, y: tableHeight / 2 - dZoneRadius, color: '#006400', value: 3 },
        // Blue - exact center of table
        { id: 4, x: tableWidth * 0.5, y: tableHeight / 2, color: '#0000FF', value: 5 },
        // Pink - pyramid spot (between center and top cushion)
        { id: 5, x: tableWidth * 0.75, y: tableHeight / 2, color: '#FF69B4', value: 6 },
        // Black - near top cushion (~9% from top = 91% from bottom)
        { id: 6, x: tableWidth * 0.91, y: tableHeight / 2, color: '#000000', value: 7 },
    ];

    colorBalls.forEach(ball => {
        balls.push({
            id: ball.id,
            x: ball.x,
            y: ball.y,
            vx: 0,
            vy: 0,
            pocketed: false,
            type: 'snooker-color',
            color: ball.color,
            value: ball.value,
        });
    });

    // Red balls - triangle behind pink (apex touching pink)
    const pinkX = tableWidth * 0.75;
    // Apex of triangle just behind pink ball, with small gap
    const startX = pinkX + ballRadius * 2.2;
    const startY = tableHeight / 2;
    const spacing = ballRadius * 2.05;

    let redId = 10;
    for (let row = 0; row < 5; row++) {
        for (let col = 0; col <= row; col++) {
            const x = startX + row * spacing * Math.cos(Math.PI / 6);
            const y = startY + (col - row / 2) * spacing;

            balls.push({
                id: redId++,
                x,
                y,
                vx: 0,
                vy: 0,
                pocketed: false,
                type: 'snooker-red',
                color: '#FF0000',
                value: 1,
            });
        }
    }

    return balls;
}

// Calculate jaw points dynamically
function getPocketJaws(pockets: { x: number; y: number }[], pocketRadius: number) {
    return pockets.map((pocket, index) => {
        const isSidePocket = index === 1 || index === 4;
        const isTop = pocket.y === 0;
        const isLeft = pocket.x === 0;

        const jawOffset = pocketRadius + POCKET_JAW_RADIUS * 0.5;

        if (isSidePocket) {
            return [
                { x: pocket.x - jawOffset, y: pocket.y + (isTop ? POCKET_CUT_DEPTH : -POCKET_CUT_DEPTH) },
                { x: pocket.x + jawOffset, y: pocket.y + (isTop ? POCKET_CUT_DEPTH : -POCKET_CUT_DEPTH) }
            ];
        } else {
            const xDir = isLeft ? 1 : -1;
            const yDir = isTop ? 1 : -1;
            return [
                { x: pocket.x + xDir * POCKET_CUT_DEPTH, y: pocket.y + jawOffset * yDir },
                { x: pocket.x + jawOffset * xDir, y: pocket.y + yDir * POCKET_CUT_DEPTH }
            ];
        }
    });
}

export function updatePhysics(balls: Ball[], gameType: GameType = 'eight-ball'): PhysicsResult {
    const dims = getTableDimensions(gameType);
    const tableWidth = dims.width;
    const tableHeight = dims.height;
    const ballRadius = dims.ballRadius;
    const pocketRadius = dims.pocketRadius;

    // Get dynamic pockets and jaws
    const pockets = getPockets(gameType);
    const pocketJaws = getPocketJaws(pockets, pocketRadius);

    const pocketedBalls: Ball[] = [];
    let firstHitBall: Ball | null = null;
    let railContact = false;
    const cueBall = balls.find(b => b.type === 'cue' && !b.pocketed) || null;
    const cueBallWasMoving = cueBall && (Math.abs(cueBall.vx) > MIN_VELOCITY || Math.abs(cueBall.vy) > MIN_VELOCITY);



    // Update positions
    balls = balls.map(ball => {
        if (ball.pocketed) return ball;

        let newX = ball.x + ball.vx;
        let newY = ball.y + ball.vy;
        let newVx = ball.vx * FRICTION;
        let newVy = ball.vy * FRICTION;

        // Apply spin effects (simplified swerve)
        if (ball.type === 'cue' && ball.spinX) {
            newVx += ball.spinX * 0.008 * Math.abs(ball.vy);
            newVy -= ball.spinX * 0.008 * Math.abs(ball.vx);
        }

        // Wall collisions
        if (newX - ballRadius < 0) {
            newX = ballRadius;
            newVx = -newVx * RESTITUTION;
            if (Math.abs(ball.vx) > MIN_VELOCITY) railContact = true;
            if (ball.spinX) newVy += ball.spinX * 0.8;
        } else if (newX + ballRadius > tableWidth) {
            newX = tableWidth - ballRadius;
            newVx = -newVx * RESTITUTION;
            if (Math.abs(ball.vx) > MIN_VELOCITY) railContact = true;
            if (ball.spinX) newVy -= ball.spinX * 0.8;
        }

        if (newY - ballRadius < 0) {
            newY = ballRadius;
            newVy = -newVy * RESTITUTION;
            if (Math.abs(ball.vy) > MIN_VELOCITY) railContact = true;
            if (ball.spinX) newVx -= ball.spinX * 0.8;
        } else if (newY + ballRadius > tableHeight) {
            newY = tableHeight - ballRadius;
            newVy = -newVy * RESTITUTION;
            if (Math.abs(ball.vy) > MIN_VELOCITY) railContact = true;
            if (ball.spinX) newVx += ball.spinX * 0.8;
        }

        // Stop very slow balls and decay spin
        if (Math.abs(newVx) < MIN_VELOCITY) newVx = 0;
        if (Math.abs(newVy) < MIN_VELOCITY) newVy = 0;

        let newSpinX = (ball.spinX || 0) * 0.98;
        let newSpinY = (ball.spinY || 0) * 0.98;
        if (Math.abs(newSpinX) < 0.01) newSpinX = 0;
        if (Math.abs(newSpinY) < 0.01) newSpinY = 0;

        return { ...ball, x: newX, y: newY, vx: newVx, vy: newVy, spinX: newSpinX, spinY: newSpinY };
    });

    // Ball-ball collisions
    for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
            if (balls[i].pocketed || balls[j].pocketed) continue;

            const dx = balls[j].x - balls[i].x;
            const dy = balls[j].y - balls[i].y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < ballRadius * 2) {
                // Track first ball hit by cue ball
                if (cueBallWasMoving && !firstHitBall) {
                    if (balls[i].type === 'cue') {
                        firstHitBall = balls[j];
                    } else if (balls[j].type === 'cue') {
                        firstHitBall = balls[i];
                    }
                }

                // Collision detected
                const nx = dx / dist;
                const ny = dy / dist;

                // Relative velocity
                const dvx = balls[i].vx - balls[j].vx;
                const dvy = balls[i].vy - balls[j].vy;
                const dvn = dvx * nx + dvy * ny;

                // Only resolve if balls are approaching
                if (dvn > 0) {
                    const impulse = dvn * RESTITUTION;

                    const spinThrow = (balls[i].spinX || 0) * 0.12;

                    balls[i] = {
                        ...balls[i],
                        vx: balls[i].vx - impulse * nx,
                        vy: balls[i].vy - impulse * ny,
                    };
                    balls[j] = {
                        ...balls[j],
                        vx: balls[j].vx + impulse * nx + spinThrow * ny,
                        vy: balls[j].vy + impulse * ny - spinThrow * nx,
                    };

                    const spinY = balls[i].spinY;
                    if (balls[i].type === 'cue' && spinY) {
                        const spinEffect = spinY * 1.2;
                        balls[i] = {
                            ...balls[i],
                            vx: balls[i].vx + spinEffect * nx,
                            vy: balls[i].vy + spinEffect * ny,
                        };
                    }
                }

                // Separate overlapping balls
                const overlap = ballRadius * 2 - dist;
                balls[i] = { ...balls[i], x: balls[i].x - overlap * nx / 2, y: balls[i].y - overlap * ny / 2 };
                balls[j] = { ...balls[j], x: balls[j].x + overlap * nx / 2, y: balls[j].y + overlap * ny / 2 };
            }
        }
    }

    // Pocket jaw collision detection
    balls = balls.map(ball => {
        if (ball.pocketed) return ball;

        const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
        if (speed < MIN_VELOCITY * 2) return ball;

        for (let pocketIndex = 0; pocketIndex < pockets.length; pocketIndex++) {
            const pocket = pockets[pocketIndex];
            const jaws = pocketJaws[pocketIndex];

            const toPocketX = pocket.x - ball.x;
            const toPocketY = pocket.y - ball.y;
            const distToPocket = Math.sqrt(toPocketX * toPocketX + toPocketY * toPocketY);

            const velNormX = ball.vx / speed;
            const velNormY = ball.vy / speed;
            const pocketNormX = toPocketX / distToPocket;
            const pocketNormY = toPocketY / distToPocket;

            const headingToPocket = velNormX * pocketNormX + velNormY * pocketNormY;

            if (distToPocket < pocketRadius * 2.5 && headingToPocket > 0.1) {
                continue;
            }

            for (const jaw of jaws) {
                const dx = ball.x - jaw.x;
                const dy = ball.y - jaw.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                const collisionDist = ballRadius + POCKET_JAW_RADIUS;

                if (dist < collisionDist && dist > 0) {
                    const nx = dx / dist;
                    const ny = dy / dist;

                    const dotProduct = ball.vx * (-nx) + ball.vy * (-ny);
                    if (dotProduct > 0) {
                        const newVx = ball.vx - 2 * dotProduct * (-nx) * RESTITUTION * 0.7;
                        const newVy = ball.vy - 2 * dotProduct * (-ny) * RESTITUTION * 0.7;

                        const overlap = collisionDist - dist;
                        const newX = ball.x + nx * overlap;
                        const newY = ball.y + ny * overlap;

                        railContact = true;
                        return { ...ball, x: newX, y: newY, vx: newVx, vy: newVy };
                    }
                }
            }
        }

        return ball;
    });

    // Check for pocketing
    balls = balls.map(ball => {
        if (ball.pocketed) return ball;

        for (const pocket of pockets) {
            const dx = ball.x - pocket.x;
            const dy = ball.y - pocket.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < pocketRadius + ballRadius * 0.5) {
                pocketedBalls.push(ball);
                return { ...ball, pocketed: true, vx: 0, vy: 0, spinX: 0, spinY: 0 };
            }
        }

        return ball;
    });

    return {
        balls,
        pocketedBalls,
        collisions: { cueBall, firstHitBall },
        railContact
    };
}

export function areBallsMoving(balls: Ball[]): boolean {
    return balls.some(ball =>
        !ball.pocketed && (Math.abs(ball.vx) > MIN_VELOCITY || Math.abs(ball.vy) > MIN_VELOCITY)
    );
}

export function shootBall(balls: Ball[], angle: number, power: number, spin?: Spin): Ball[] {
    const cueBall = balls.find(b => b.type === 'cue' && !b.pocketed);
    if (!cueBall) return balls;

    const velocity = power * 25; // Max velocity

    // Apply squirt (deflection from side spin)
    const squirt = spin ? -spin.x * 0.05 : 0;
    const adjustedAngle = angle + squirt;

    const vx = Math.cos(adjustedAngle) * velocity;
    const vy = Math.sin(adjustedAngle) * velocity;

    return balls.map(ball =>
        ball.id === cueBall.id
            ? {
                ...ball,
                vx,
                vy,
                spinX: spin?.x || 0,
                spinY: spin?.y || 0
            }
            : ball
    );
}

export function respawnCueBall(balls: Ball[]): Ball[] {
    return balls.map(ball =>
        ball.type === 'cue'
            ? { ...ball, x: TABLE_WIDTH * 0.25, y: TABLE_HEIGHT / 2, pocketed: false, vx: 0, vy: 0 }
            : ball
    );
}

export function ballsToBallStates(balls: Ball[]): BallState[] {
    return balls.map(ball => ({
        id: ball.id,
        x: ball.x,
        y: ball.y,
        pocketed: ball.pocketed,
        type: ball.type,
        color: ball.color,
        value: ball.value,
    }));
}

export function ballStatesToBalls(states: BallState[]): Ball[] {
    return states.map(state => ({
        ...state,
        vx: 0,
        vy: 0,
    }));
}

export function createInitialGameState(gameType: 'eight-ball' | 'nine-ball' | 'snooker'): GameState {
    let balls: Ball[];

    switch (gameType) {
        case 'nine-ball':
            balls = createNineBallBalls();
            break;
        case 'snooker':
            balls = createSnookerBalls();
            break;
        default:
            balls = createEightBallBalls();
    }

    return {
        balls: ballsToBallStates(balls),
        currentPlayer: 1,
        player1Type: null,
        player2Type: null,
        gameType,
        isBreak: true,
        winner: null,
        player1Score: 0,
        player2Score: 0,
    };
}

import { Ball, BALL_RADIUS, TABLE_WIDTH, TABLE_HEIGHT, POCKETS } from './physics';

export type AIDifficulty = 'easy' | 'medium' | 'hard';

interface ShotResult {
    angle: number;
    power: number;
}

export function calculateAIShot(
    balls: Ball[],
    targetBallIds: number[],
    difficulty: AIDifficulty = 'medium'
): ShotResult {
    const cueBall = balls.find(b => b.type === 'cue' && !b.pocketed);
    if (!cueBall) {
        return { angle: 0, power: 0.5 };
    }

    const targetBalls = balls.filter(b => targetBallIds.includes(b.id) && !b.pocketed);

    if (targetBalls.length === 0) {
        // No valid targets, hit random ball
        const anyBall = balls.find(b => b.type !== 'cue' && !b.pocketed);
        if (anyBall) {
            const angle = Math.atan2(anyBall.y - cueBall.y, anyBall.x - cueBall.x);
            return { angle, power: 0.5 };
        }
        return { angle: 0, power: 0.5 };
    }

    // Find best shot
    let bestShot: ShotResult | null = null;
    let bestScore = -Infinity;

    for (const targetBall of targetBalls) {
        for (const pocket of POCKETS) {
            const shot = evaluateShot(cueBall, targetBall, pocket, balls, difficulty);
            if (shot && shot.score > bestScore) {
                bestScore = shot.score;
                bestShot = { angle: shot.angle, power: shot.power };
            }
        }
    }

    if (bestShot) {
        // Add some randomness based on difficulty
        const errorFactor = difficulty === 'easy' ? 0.15 : difficulty === 'medium' ? 0.05 : 0.01;
        bestShot.angle += (Math.random() - 0.5) * errorFactor * Math.PI;
        bestShot.power = Math.max(0.3, Math.min(1, bestShot.power + (Math.random() - 0.5) * errorFactor));
        return bestShot;
    }

    // Default: hit first target ball directly
    const target = targetBalls[0];
    const angle = Math.atan2(target.y - cueBall.y, target.x - cueBall.x);
    return { angle, power: 0.6 };
}

function evaluateShot(
    cueBall: Ball,
    targetBall: Ball,
    pocket: { x: number; y: number },
    allBalls: Ball[],
    difficulty: AIDifficulty
): { angle: number; power: number; score: number } | null {
    // Calculate angle to hit target ball into pocket
    const ballToPocketAngle = Math.atan2(pocket.y - targetBall.y, pocket.x - targetBall.x);

    // Calculate where cue ball needs to hit target ball
    const hitPointX = targetBall.x - Math.cos(ballToPocketAngle) * BALL_RADIUS * 2;
    const hitPointY = targetBall.y - Math.sin(ballToPocketAngle) * BALL_RADIUS * 2;

    // Angle from cue ball to hit point
    const cueToBallAngle = Math.atan2(hitPointY - cueBall.y, hitPointX - cueBall.x);

    // Distance calculations
    const cueToBallDist = Math.sqrt(
        Math.pow(hitPointX - cueBall.x, 2) + Math.pow(hitPointY - cueBall.y, 2)
    );
    const ballToPocketDist = Math.sqrt(
        Math.pow(pocket.x - targetBall.x, 2) + Math.pow(pocket.y - targetBall.y, 2)
    );

    // Check if path is clear
    const isPathClear = checkPathClear(cueBall.x, cueBall.y, hitPointX, hitPointY, allBalls, [cueBall.id, targetBall.id]);

    if (!isPathClear && difficulty !== 'hard') {
        return null;
    }

    // Calculate score
    let score = 100;

    // Prefer closer shots
    score -= cueToBallDist * 0.1;
    score -= ballToPocketDist * 0.05;

    // Penalize blocked paths significantly
    if (!isPathClear) {
        score -= 50;
    }

    // Prefer center pockets less (they're harder)
    if (pocket.x === TABLE_WIDTH / 2) {
        score -= 10;
    }

    // Calculate power based on distance
    const totalDist = cueToBallDist + ballToPocketDist;
    const power = Math.min(1, Math.max(0.3, totalDist / (TABLE_WIDTH * 0.8)));

    return {
        angle: cueToBallAngle,
        power,
        score,
    };
}

function checkPathClear(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    balls: Ball[],
    excludeIds: number[]
): boolean {
    const otherBalls = balls.filter(b => !excludeIds.includes(b.id) && !b.pocketed);

    for (const ball of otherBalls) {
        const dist = pointToLineDistance(ball.x, ball.y, x1, y1, x2, y2);
        if (dist < BALL_RADIUS * 2.2) {
            return false;
        }
    }

    return true;
}

function pointToLineDistance(
    px: number,
    py: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number
): number {
    const A = px - x1;
    const B = py - y1;
    const C = x2 - x1;
    const D = y2 - y1;

    const dot = A * C + B * D;
    const lenSq = C * C + D * D;
    let param = -1;

    if (lenSq !== 0) {
        param = dot / lenSq;
    }

    let xx, yy;

    if (param < 0) {
        xx = x1;
        yy = y1;
    } else if (param > 1) {
        xx = x2;
        yy = y2;
    } else {
        xx = x1 + param * C;
        yy = y1 + param * D;
    }

    const dx = px - xx;
    const dy = py - yy;

    return Math.sqrt(dx * dx + dy * dy);
}

export function getValidTargetBalls(
    balls: Ball[],
    playerType: 'solids' | 'stripes' | null,
    gameType: 'eight-ball' | 'nine-ball' | 'snooker',
    isBreak: boolean,
    snookerTarget?: 'red' | 'color' | 'clearance',
    snookerClearanceOrder?: number
): number[] {
    if (isBreak) {
        // On break, can hit any ball (except 8 in 8-ball)
        return balls.filter(b => b.type !== 'cue' && b.type !== 'eight' && !b.pocketed).map(b => b.id);
    }

    switch (gameType) {
        case 'eight-ball':
            if (!playerType) {
                // Type not assigned yet, can hit any
                return balls.filter(b => b.type !== 'cue' && b.type !== 'eight' && !b.pocketed).map(b => b.id);
            }

            const myBalls = balls.filter(b =>
                b.type === (playerType === 'solids' ? 'solid' : 'stripe') && !b.pocketed
            );

            if (myBalls.length === 0) {
                // All my balls pocketed, go for 8
                return balls.filter(b => b.type === 'eight' && !b.pocketed).map(b => b.id);
            }

            return myBalls.map(b => b.id);

        case 'nine-ball':
            // Must hit lowest numbered ball first
            const lowestBall = balls
                .filter(b => b.type !== 'cue' && !b.pocketed)
                .sort((a, b) => a.id - b.id)[0];
            return lowestBall ? [lowestBall.id] : [];

        case 'snooker':
            // Snooker color order for clearance
            const colorOrder = [1, 2, 3, 4, 5, 6]; // Yellow, Green, Brown, Blue, Pink, Black

            if (snookerTarget === 'red') {
                // Target reds
                const reds = balls.filter(b => b.type === 'snooker-red' && !b.pocketed);
                return reds.map(b => b.id);
            } else if (snookerTarget === 'color') {
                // Can hit any color
                return balls.filter(b => b.type === 'snooker-color' && !b.pocketed).map(b => b.id);
            } else if (snookerTarget === 'clearance') {
                // Must hit specific color in order
                const nextColorId = colorOrder[snookerClearanceOrder || 0];
                const targetBall = balls.find(b => b.id === nextColorId && !b.pocketed);
                return targetBall ? [targetBall.id] : [];
            }

            // Default: try reds first, then colors
            const reds = balls.filter(b => b.type === 'snooker-red' && !b.pocketed);
            if (reds.length > 0) {
                return reds.map(b => b.id);
            }
            return balls.filter(b => b.type === 'snooker-color' && !b.pocketed).map(b => b.id);

        default:
            return [];
    }
}

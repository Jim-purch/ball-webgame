'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
    Ball,
    Spin,
    GameType,
    createEightBallBalls,
    createNineBallBalls,
    createSnookerBalls,
    updatePhysics,
    areBallsMoving,
    shootBall,
    respawnCueBall,
    ballsToBallStates,
    ballStatesToBalls,
    getDZoneBounds,
    getKitchenBounds,
    getTableDimensions,
    TABLE_WIDTH,
    TABLE_HEIGHT,
    BALL_RADIUS,
} from '@/lib/physics';
import { GameState, BallState } from '@/lib/supabase';
import { calculateAIShot, getValidTargetBalls, AIDifficulty } from '@/lib/ai';

import { RuleSet, getDefaultRuleSet, EightBallConfig } from '@/lib/rules';

interface UseGameOptions {
    gameType: 'eight-ball' | 'nine-ball' | 'snooker';
    mode: 'local' | 'ai' | 'online';
    aiDifficulty?: AIDifficulty;
    onStateChange?: (state: GameState) => void;
    initialState?: GameState;
    ruleSet?: RuleSet;
}

export function useGame({
    gameType,
    mode,
    aiDifficulty = 'medium',
    onStateChange,
    initialState,
    ruleSet,
}: UseGameOptions) {
    const [balls, setBalls] = useState<Ball[]>([]);
    const [currentPlayer, setCurrentPlayer] = useState<1 | 2>(1);
    const [player1Type, setPlayer1Type] = useState<'solids' | 'stripes' | null>(null);
    const [player2Type, setPlayer2Type] = useState<'solids' | 'stripes' | null>(null);
    const [isBreak, setIsBreak] = useState(true);
    const [winner, setWinner] = useState<1 | 2 | null>(null);
    const [player1Score, setPlayer1Score] = useState(0);
    const [player2Score, setPlayer2Score] = useState(0);
    const [isMoving, setIsMoving] = useState(false);
    const [player1PocketedBalls, setPlayer1PocketedBalls] = useState<Ball[]>([]);
    const [player2PocketedBalls, setPlayer2PocketedBalls] = useState<Ball[]>([]);
    // Snooker-specific state: tracks current target type
    const [snookerTarget, setSnookerTarget] = useState<'red' | 'color' | 'clearance'>('red');
    const [snookerClearanceOrder, setSnookerClearanceOrder] = useState(0); // 0=yellow, 1=green, 2=brown, 3=blue, 4=pink, 5=black

    // Rule Set State
    const [activeRuleSet, setActiveRuleSet] = useState<RuleSet>(() => getDefaultRuleSet(gameType));

    const animationRef = useRef<number | undefined>(undefined);
    const lastPocketedRef = useRef<Ball[]>([]);
    const firstHitBallRef = useRef<Ball | null>(null);
    const railContactRef = useRef<boolean>(false);

    // Ball-in-hand state for foul handling
    // Ball-in-hand state for foul handling
    // 'full' = can place anywhere (Standard 8-ball/9-ball)
    // 'kitchen' = can only place behind head string (Old school 8-ball/Pub rules)
    // 'd-zone' = can only place in D-zone (Snooker)
    // null = normal play
    const [ballInHand, setBallInHand] = useState<'full' | 'kitchen' | 'd-zone' | null>(null);

    // Initialize game
    const initGame = useCallback(() => {
        let initialBalls: Ball[];
        switch (gameType) {
            case 'nine-ball':
                initialBalls = createNineBallBalls();
                break;
            case 'snooker':
                initialBalls = createSnookerBalls();
                break;
            default:
                initialBalls = createEightBallBalls();
        }

        setBalls(initialBalls);
        setCurrentPlayer(1);
        setPlayer1Type(null);
        setPlayer2Type(null);
        setIsBreak(true);
        setWinner(null);
        setPlayer1Score(0);
        setPlayer2Score(0);
        setIsMoving(false);
        setPlayer1PocketedBalls([]);
        setPlayer2PocketedBalls([]);
        setSnookerTarget('red');
        setSnookerClearanceOrder(0);

        // For snooker, player must place cue ball in D-zone at start
        if (gameType === 'snooker') {
            setBallInHand('d-zone');
            // Move cue ball off-table until placed
            setBalls(prev => prev.map(b =>
                b.type === 'cue' ? { ...b, x: -100, y: -100 } : b
            ));
        } else {
            setBallInHand(null);
        }

        // Initialize rules
        if (ruleSet) {
            setActiveRuleSet(ruleSet);
        } else {
            setActiveRuleSet(getDefaultRuleSet(gameType));
        }

        lastPocketedRef.current = [];
    }, [gameType, ruleSet]);

    useEffect(() => {
        if (initialState) {
            setBalls(ballStatesToBalls(initialState.balls));
            setCurrentPlayer(initialState.currentPlayer);
            setPlayer1Type(initialState.player1Type);
            setPlayer2Type(initialState.player2Type);
            setIsBreak(initialState.isBreak);
            setWinner(initialState.winner);
            setPlayer1Score(initialState.player1Score);
            setPlayer2Score(initialState.player2Score);
        } else {
            initGame();
        }
    }, [initGame, initialState]);

    // Initialize with null to avoid "used before declaration" error (handleTurnEnd defined below)
    const handleTurnEndRef = useRef<((...args: any[]) => void) | null>(null);

    // Physics loop
    useEffect(() => {
        if (!isMoving) return;

        const update = () => {
            setBalls(prevBalls => {
                const result = updatePhysics(prevBalls, gameType);
                const { balls: newBalls, pocketedBalls, collisions, railContact } = result;

                // Track pocketed balls
                if (pocketedBalls.length > 0) {
                    lastPocketedRef.current = [...lastPocketedRef.current, ...pocketedBalls];
                }

                // Track first hit ball (only set once per shot)
                if (collisions.firstHitBall && !firstHitBallRef.current) {
                    firstHitBallRef.current = collisions.firstHitBall;
                }

                // Track rail contact
                if (railContact) {
                    railContactRef.current = true;
                }

                if (!areBallsMoving(newBalls)) {
                    // All balls stopped - process turn end
                    // All balls stopped - process turn end
                    // Use ref to ensure we have latest state/logic
                    setTimeout(() => {
                        if (handleTurnEndRef.current) {
                            handleTurnEndRef.current(
                                newBalls,
                                lastPocketedRef.current,
                                firstHitBallRef.current,
                                railContactRef.current
                            );
                        }
                    }, 100);
                    setIsMoving(false);
                    return newBalls;
                }

                return newBalls;
            });

            animationRef.current = requestAnimationFrame(update);
        };

        animationRef.current = requestAnimationFrame(update);

        return () => {
            if (animationRef.current) {
                cancelAnimationFrame(animationRef.current);
            }
        };
    }, [isMoving]);

    const handleTurnEnd = useCallback((finalBalls: Ball[], pocketedBalls: Ball[], firstHitBall: Ball | null, hadRailContact: boolean) => {
        const cueBallPocketed = pocketedBalls.some(b => b.type === 'cue');
        const eightBallPocketed = pocketedBalls.some(b => b.type === 'eight');
        const playerType = currentPlayer === 1 ? player1Type : player2Type;

        let updatedBalls = [...finalBalls];
        let isFoul = false;

        // ============ 8-BALL RULES (WPA) ============
        if (gameType === 'eight-ball') {
            // Foul 1: Cue ball pocketed (scratch)
            if (cueBallPocketed) {
                isFoul = true;
            }

            // Foul 2: No ball hit (except on break)
            if (!firstHitBall && !isBreak) {
                isFoul = true;
            }

            // Foul 3: Hit wrong ball first (after types assigned)
            if (playerType && firstHitBall && !isBreak) {
                const targetType = playerType === 'solids' ? 'solid' : 'stripe';
                const remainingOwnBalls = finalBalls.filter(b =>
                    b.type === targetType && !b.pocketed
                );

                if (remainingOwnBalls.length > 0) {
                    if (firstHitBall.type !== targetType) {
                        isFoul = true;
                    }
                } else {
                    // All own balls pocketed, must hit 8-ball first
                    if (firstHitBall.type !== 'eight') {
                        isFoul = true;
                    }
                }
            }

            // Foul 4: No rail contact after hit (unless ball pocketed)
            // DISABLED: Relaxing this rule for better playability/casual rules
            // if (!hadRailContact && pocketedBalls.length === 0 && !isBreak && firstHitBall) {
            //     isFoul = true;
            // }

            // Win/Loss conditions for 8-ball
            if (eightBallPocketed) {
                if (playerType) {
                    const remainingBalls = finalBalls.filter(b =>
                        b.type === (playerType === 'solids' ? 'solid' : 'stripe') && !b.pocketed
                    );

                    const config = activeRuleSet.config as EightBallConfig;

                    // Win: cleared all own balls, legally pocketed 8-ball
                    if (remainingBalls.length === 0 && !cueBallPocketed && !isFoul) {
                        setWinner(currentPlayer);
                    } else {
                        // Loss conditions based on rules
                        let isLoss = false;

                        if (cueBallPocketed && config.lossOnEightBallScratch) {
                            isLoss = true; // APA Style: Scratch on 8 is loss
                        } else if (isFoul && config.lossOnEightBallFoul) {
                            isLoss = true; // Strict rules: Foul on 8 is loss
                        } else if (remainingBalls.length > 0) {
                            isLoss = true; // Early 8-ball is always loss
                        } else if (cueBallPocketed) {
                            // WPA: Scratch on 8 is ONLY loss if 8 is also pocketed (which it is here)
                            // Actually WPA rule: 8-ball pocketed + foul = loss.
                            isLoss = true;
                        }

                        if (isLoss) {
                            setWinner(currentPlayer === 1 ? 2 : 1);
                        } else {
                            // If it's not a loss (e.g. some variations might just spot it?), usually 8-ball pocketed + foul is loss.
                            // In almost all standard rules, pocketing 8-ball with a foul (including scratch) is a loss.
                            setWinner(currentPlayer === 1 ? 2 : 1);
                        }
                    }
                } else {
                    // 8-ball pocketed before type assignment = loss (Standard)
                    setWinner(currentPlayer === 1 ? 2 : 1);
                }
                return;
            }

            // Assign ball types on first pocket after break (open table)
            if (!player1Type && !isBreak && !isFoul) {
                const solidPocketed = pocketedBalls.some(b => b.type === 'solid');
                const stripePocketed = pocketedBalls.some(b => b.type === 'stripe');

                if (solidPocketed && !stripePocketed) {
                    setPlayer1Type(currentPlayer === 1 ? 'solids' : 'stripes');
                    setPlayer2Type(currentPlayer === 1 ? 'stripes' : 'solids');
                } else if (stripePocketed && !solidPocketed) {
                    setPlayer1Type(currentPlayer === 1 ? 'stripes' : 'solids');
                    setPlayer2Type(currentPlayer === 1 ? 'solids' : 'stripes');
                }
            }

            // Determine turn switching for 8-ball
            let keepTurn = false;
            const validPocket = pocketedBalls.some(b => b.type !== 'cue' && b.type !== 'eight');

            if (isBreak) {
                // Break: keep turn only if pocketed a ball and no foul
                keepTurn = validPocket && !isFoul;
            } else if (!playerType) {
                // Open table: keep turn if pocketed valid ball without foul
                keepTurn = validPocket && !isFoul;
            } else {
                // After assignment: must pocket own ball type
                const targetType = playerType === 'solids' ? 'solid' : 'stripe';
                const pocketedOwn = pocketedBalls.some(b => b.type === targetType);
                keepTurn = pocketedOwn && !isFoul;
            }

            // Handle ball-in-hand on foul
            if (cueBallPocketed || isFoul) {
                if (cueBallPocketed) {
                    updatedBalls = updatedBalls.map(b =>
                        b.type === 'cue' ? { ...b, pocketed: false, x: -100, y: -100, vx: 0, vy: 0 } : b
                    );
                }

                const config = activeRuleSet.config as EightBallConfig;

                // Specific Rule: Break Fouls are usually "Kitchen" even if standard fouls are "Ball-in-Hand"
                // WPA Rule 3.3: "If the breaker fouls... incoming player has cue ball in hand behind the head string."
                if (isBreak) {
                    setBallInHand('kitchen');
                } else if (config.foulOnScratch === 'ball-in-hand' || config.foulOnAllFouls === 'ball-in-hand') {
                    setBallInHand('full');
                } else {
                    setBallInHand('kitchen'); // For pub rules
                }

                setBalls(updatedBalls);
            }

            // Track pocketed balls for scoreboard
            const scorableBalls = pocketedBalls.filter(b => b.type !== 'cue');
            if (scorableBalls.length > 0) {
                if (currentPlayer === 1) {
                    setPlayer1PocketedBalls(prev => [...prev, ...scorableBalls]);
                } else {
                    setPlayer2PocketedBalls(prev => [...prev, ...scorableBalls]);
                }
            }

            if (!keepTurn) {
                setCurrentPlayer(prev => prev === 1 ? 2 : 1);
            }
            setIsBreak(false);
        }

        // ============ 9-BALL RULES (WPA) ============
        else if (gameType === 'nine-ball') {
            // Find lowest numbered ball on table
            const lowestBall = finalBalls
                .filter(b => b.type !== 'cue' && !b.pocketed)
                .sort((a, b) => a.id - b.id)[0];
            const lowestId = lowestBall?.id || 1;

            // Foul 1: Cue ball pocketed
            if (cueBallPocketed) {
                isFoul = true;
            }

            // Foul 2: Did not hit lowest ball first (except on break)
            if (!isBreak && firstHitBall && firstHitBall.id !== lowestId) {
                // Find what was the lowest ball BEFORE this shot
                const allBallsBeforeShot = [...finalBalls, ...pocketedBalls];
                const lowestBeforeShot = allBallsBeforeShot
                    .filter(b => b.type !== 'cue')
                    .sort((a, b) => a.id - b.id)[0];
                if (lowestBeforeShot && firstHitBall.id !== lowestBeforeShot.id) {
                    isFoul = true;
                }
            }

            // Foul 3: No ball hit
            if (!firstHitBall && !isBreak) {
                isFoul = true;
            }

            // Foul 4: No rail contact after hit (unless ball pocketed)
            // DISABLED: Relaxing this rule for better playability/casual rules
            // if (!hadRailContact && pocketedBalls.length === 0 && !isBreak && firstHitBall) {
            //     isFoul = true;
            // }

            // Win condition: 9-ball legally pocketed
            const nineBallPocketed = pocketedBalls.some(b => b.id === 9);
            if (nineBallPocketed && !isFoul) {
                setWinner(currentPlayer);
                return;
            }

            // If 9-ball pocketed with foul, respot it
            if (nineBallPocketed && isFoul) {
                updatedBalls = updatedBalls.map(b =>
                    b.id === 9 ? { ...b, pocketed: false, x: 400, y: 200, vx: 0, vy: 0 } : b
                );
            }

            // Handle ball-in-hand on foul
            if (cueBallPocketed || isFoul) {
                if (cueBallPocketed) {
                    updatedBalls = updatedBalls.map(b =>
                        b.type === 'cue' ? { ...b, pocketed: false, x: -100, y: -100, vx: 0, vy: 0 } : b
                    );
                }
                setBallInHand('full'); // 9-ball allows placement anywhere
            }
            setBalls(updatedBalls);

            // Track pocketed balls
            const scorableBalls = pocketedBalls.filter(b => b.type !== 'cue' && b.id !== 9);
            if (scorableBalls.length > 0) {
                if (currentPlayer === 1) {
                    setPlayer1PocketedBalls(prev => [...prev, ...scorableBalls]);
                } else {
                    setPlayer2PocketedBalls(prev => [...prev, ...scorableBalls]);
                }
            }

            // Keep turn if pocketed any ball without foul
            const validPocket = pocketedBalls.some(b => b.type !== 'cue');
            const keepTurn = validPocket && !isFoul;

            if (!keepTurn) {
                setCurrentPlayer(prev => prev === 1 ? 2 : 1);
            }
            setIsBreak(false);
        }

        // ============ SNOOKER RULES (WPBSA) ============
        else if (gameType === 'snooker') {
            // Snooker color ball values for clearance order
            const colorOrder = [
                { id: 1, value: 2, x: 200, y: 200 },   // Yellow
                { id: 2, value: 3, x: 200, y: 132 },   // Green
                { id: 3, value: 4, x: 200, y: 268 },   // Brown
                { id: 4, value: 5, x: 320, y: 200 },   // Blue
                { id: 5, value: 6, x: 480, y: 200 },   // Pink
                { id: 6, value: 7, x: 680, y: 200 },   // Black
            ];

            // Check remaining reds
            const remainingReds = finalBalls.filter(b => b.type === 'snooker-red' && !b.pocketed);
            const isInClearance = remainingReds.length === 0 && snookerTarget !== 'red';

            // Foul detection
            if (cueBallPocketed) {
                isFoul = true;
            }
            if (!firstHitBall) {
                isFoul = true;
            }

            // Check if hit correct ball
            if (firstHitBall && !isFoul) {
                if (snookerTarget === 'red') {
                    if (firstHitBall.type !== 'snooker-red') {
                        isFoul = true;
                    }
                } else if (snookerTarget === 'color') {
                    if (firstHitBall.type !== 'snooker-color') {
                        isFoul = true;
                    }
                } else if (snookerTarget === 'clearance') {
                    // Must hit the next color in order
                    const nextColorId = colorOrder[snookerClearanceOrder]?.id;
                    if (firstHitBall.id !== nextColorId) {
                        isFoul = true;
                    }
                }
            }

            // Calculate foul penalty (minimum 4, or value of ball involved)
            let foulPenalty = 4;
            // Fix: firstHitBall might be null/undefined if missed, use default 0
            if (isFoul && firstHitBall?.value) {
                foulPenalty = Math.max(4, firstHitBall.value);
            }

            // Apply foul penalty to opponent
            if (isFoul) {
                if (currentPlayer === 1) {
                    setPlayer2Score(prev => prev + foulPenalty);
                } else {
                    setPlayer1Score(prev => prev + foulPenalty);
                }
            }

            // Calculate points scored (only if no foul)
            if (!isFoul) {
                const pointsScored = pocketedBalls.reduce((sum, ball) => sum + (ball.value || 0), 0);
                if (currentPlayer === 1) {
                    setPlayer1Score(prev => prev + pointsScored);
                } else {
                    setPlayer2Score(prev => prev + pointsScored);
                }
            }

            // Handle ball respotting and target switching
            let newSnookerTarget = snookerTarget;
            let newClearanceOrder = snookerClearanceOrder;

            if (!isFoul && pocketedBalls.length > 0) {
                const pocketedReds = pocketedBalls.filter(b => b.type === 'snooker-red');
                const pocketedColors = pocketedBalls.filter(b => b.type === 'snooker-color');

                if (snookerTarget === 'red' && pocketedReds.length > 0) {
                    // Pocketed red(s), now target color
                    newSnookerTarget = 'color';
                } else if (snookerTarget === 'color' && pocketedColors.length > 0) {
                    // Pocketed color, respot it and target red (if reds remain)
                    const colorBall = pocketedColors[0];
                    const colorInfo = colorOrder.find(c => c.id === colorBall.id);
                    if (colorInfo && remainingReds.length > 0) {
                        // Respot the color ball
                        updatedBalls = updatedBalls.map(b =>
                            b.id === colorBall.id
                                ? { ...b, pocketed: false, x: colorInfo.x, y: colorInfo.y, vx: 0, vy: 0 }
                                : b
                        );
                        newSnookerTarget = 'red';
                    } else if (remainingReds.length === 0) {
                        // No more reds, enter clearance
                        newSnookerTarget = 'clearance';
                        newClearanceOrder = 0;
                    }
                } else if (snookerTarget === 'clearance' && pocketedColors.length > 0) {
                    // Pocketed color in clearance, move to next
                    newClearanceOrder = snookerClearanceOrder + 1;
                    if (newClearanceOrder >= 6) {
                        // All colors cleared, game over
                        // Determine winner by score
                        setTimeout(() => {
                            if (player1Score > player2Score) {
                                setWinner(1);
                            } else if (player2Score > player1Score) {
                                setWinner(2);
                            }
                        }, 100);
                        return;
                    }
                }
            }

            // If all reds gone and we were targeting red, switch to clearance
            if (remainingReds.length === 0 && snookerTarget === 'red') {
                newSnookerTarget = 'clearance';
                newClearanceOrder = 0;
            }

            // After color in non-clearance, if no reds left, enter clearance
            if (snookerTarget === 'color' && remainingReds.length === 0) {
                newSnookerTarget = 'clearance';
                newClearanceOrder = 0;
            }

            setSnookerTarget(newSnookerTarget);
            setSnookerClearanceOrder(newClearanceOrder);

            // Handle ball-in-hand on foul (snooker uses D-zone)
            // In Snooker, ball-in-hand (D-zone) is ONLY given if cue ball is pocketed (or forced off table)
            // Other fouls just result in penalty points and turn switch
            if (cueBallPocketed) {
                updatedBalls = updatedBalls.map(b =>
                    b.type === 'cue' ? { ...b, pocketed: false, x: -100, y: -100, vx: 0, vy: 0 } : b
                );
                setBallInHand('d-zone');
            } else {
                // If foul but cue ball on table, no ball-in-hand, next player plays from where it lies
                // (Unless we implemented "Miss" rule to replace, but ignoring for now)
                setBallInHand(null);
            }
            setBalls(updatedBalls);

            // Keep turn if scored without foul
            const validPocket = pocketedBalls.some(b => b.type !== 'cue');
            const keepTurn = validPocket && !isFoul;

            if (!keepTurn) {
                setCurrentPlayer(prev => prev === 1 ? 2 : 1);
                // On turn switch after foul, reset target appropriately
                if (isFoul) {
                    if (remainingReds.length > 0) {
                        setSnookerTarget('red');
                    }
                }
            }

            setIsBreak(false);
        }

        railContactRef.current = false;
    }, [gameType, currentPlayer, player1Type, player2Type, isBreak, snookerTarget, snookerClearanceOrder, player1Score, player2Score]);

    useEffect(() => {
        handleTurnEndRef.current = handleTurnEnd;
    }, [handleTurnEnd]);

    const shoot = useCallback((angle: number, power: number, spin?: Spin) => {
        if (isMoving || winner || ballInHand) return; // Can't shoot during ball-in-hand

        lastPocketedRef.current = [];
        firstHitBallRef.current = null;
        railContactRef.current = false;
        setBalls(prevBalls => shootBall(prevBalls, angle, power, spin));
        setIsMoving(true);
    }, [isMoving, winner, ballInHand]);

    // Place cue ball during ball-in-hand
    const placeCueBall = useCallback((x: number, y: number) => {
        if (!ballInHand) return false;

        // Validate position based on ball-in-hand type
        if (ballInHand === 'd-zone') {
            const dZone = getDZoneBounds(gameType);
            if (!dZone.isInDZone(x, y)) return false;
        } else if (ballInHand === 'kitchen') {
            const kitchen = getKitchenBounds(gameType);
            if (!kitchen.isInKitchen(x, y)) return false;
        }

        // Check for collision with other balls
        const dims = getTableDimensions(gameType);
        const ballRadius = dims.ballRadius;

        // Ensure within table bounds
        if (x < ballRadius || x > dims.width - ballRadius ||
            y < ballRadius || y > dims.height - ballRadius) {
            return false;
        }

        // Check collision with other balls
        const hasCollision = balls.some(b => {
            if (b.type === 'cue' || b.pocketed) return false;
            const dx = b.x - x;
            const dy = b.y - y;
            return Math.sqrt(dx * dx + dy * dy) < ballRadius * 2;
        });

        if (hasCollision) return false;

        // Place the cue ball
        setBalls(prevBalls => prevBalls.map(b =>
            b.type === 'cue' ? { ...b, x, y, vx: 0, vy: 0, pocketed: false } : b
        ));
        setBallInHand(null);
        return true;
    }, [ballInHand, balls, gameType]);

    // Get valid target balls based on current state
    const getValidTargetBallIds = useCallback(() => {
        if (!balls.length || winner) return [];

        if (gameType === 'eight-ball') {
            const playerType = currentPlayer === 1 ? player1Type : player2Type;
            if (isBreak) return balls.filter(b => b.type !== 'cue').map(b => b.id);

            // Open table - any ball except 8-ball is valid (unless all pocketed)
            if (!playerType) {
                return balls.filter(b => b.type !== 'cue' && b.type !== 'eight' && !b.pocketed).map(b => b.id);
            }

            // Assigned table
            const targetType = playerType === 'solids' ? 'solid' : 'stripe';
            const remainingOwnBalls = balls.filter(b => b.type === targetType && !b.pocketed);

            if (remainingOwnBalls.length > 0) {
                return remainingOwnBalls.map(b => b.id);
            } else {
                // Must hit 8-ball
                return balls.filter(b => b.type === 'eight' && !b.pocketed).map(b => b.id);
            }
        } else if (gameType === 'nine-ball') {
            // Must hit lowest numbered ball
            const lowestBall = balls
                .filter(b => b.type !== 'cue' && !b.pocketed)
                .sort((a, b) => a.id - b.id)[0];
            return lowestBall ? [lowestBall.id] : [];
        } else if (gameType === 'snooker') {
            if (snookerTarget === 'red') {
                return balls.filter(b => b.type === 'snooker-red' && !b.pocketed).map(b => b.id);
            } else if (snookerTarget === 'color') {
                return balls.filter(b => b.type === 'snooker-color' && !b.pocketed).map(b => b.id);
            } else if (snookerTarget === 'clearance') {
                const colorOrder = [1, 2, 3, 4, 5, 6]; // Yellow to Black ids
                const targetId = colorOrder[snookerClearanceOrder];
                return targetId ? [targetId] : [];
            }
        }

        return [];
    }, [balls, gameType, currentPlayer, player1Type, player2Type, isBreak, winner, snookerTarget, snookerClearanceOrder]);

    // AI turn
    useEffect(() => {
        if (mode !== 'ai' || currentPlayer !== 2 || isMoving || winner) return;

        const timer = setTimeout(() => {
            // AI Ball-in-Hand Handling
            if (ballInHand) {
                // Place randomly within valid bounds
                const dims = getTableDimensions(gameType);
                let x = 0, y = 0;
                let valid = false;

                // Try to place randomly up to 50 times
                for (let i = 0; i < 50; i++) {
                    if (ballInHand === 'd-zone') {
                        // Simplify: Just center of D for now
                        const dZone = getDZoneBounds(gameType);
                        x = dZone.baulkLineX - 20;
                        y = dZone.centerY;
                    } else if (ballInHand === 'kitchen') {
                        const kitchen = getKitchenBounds(gameType);
                        x = Math.random() * (kitchen.headStringX - dims.ballRadius * 2) + dims.ballRadius;
                        y = Math.random() * (dims.height - dims.ballRadius * 2) + dims.ballRadius;
                    } else {
                        // Full table
                        x = Math.random() * (dims.width - dims.ballRadius * 2) + dims.ballRadius;
                        y = Math.random() * (dims.height - dims.ballRadius * 2) + dims.ballRadius;
                    }

                    // We need to call the internal check logic, but we can't easily access the "onPlaceCueBall" check
                    // from here without refactoring. 
                    // Instead, we just call placeCueBall and check result.
                    if (placeCueBall(x, y)) {
                        valid = true;
                        break;
                    }
                }

                // If failed to place (unlikely), force it somewhere safe?
                if (!valid) {
                    // Fallback to center if open?
                    placeCueBall(dims.width * 0.25, dims.height / 2);
                }
                return; // Wait for next tick to shoot
            }

            const playerType = player2Type;
            const targetBalls = getValidTargetBalls(balls, playerType, gameType, isBreak, snookerTarget, snookerClearanceOrder);
            const shot = calculateAIShot(balls, targetBalls, aiDifficulty);
            shoot(shot.angle, shot.power);
        }, 1000); // Delay for natural feel

        return () => clearTimeout(timer);
    }, [mode, currentPlayer, isMoving, winner, balls, player2Type, gameType, isBreak, aiDifficulty, shoot, ballInHand, placeCueBall]);

    // Sync state changes (only when balls are stationary to avoid flooding realtime updates)
    useEffect(() => {
        if (!onStateChange || isMoving || balls.length === 0) return;

        const state: GameState = {
            balls: ballsToBallStates(balls),
            currentPlayer,
            player1Type,
            player2Type,
            gameType,
            isBreak,
            winner,
            player1Score,
            player2Score,
        };

        onStateChange(state);
    }, [balls, currentPlayer, player1Type, player2Type, gameType, isBreak, winner, player1Score, player2Score, isMoving, onStateChange]);

    return {
        balls,
        currentPlayer,
        player1Type,
        player2Type,
        isBreak,
        winner,
        player1Score,
        player2Score,
        isMoving,
        player1PocketedBalls,
        player2PocketedBalls,
        snookerTarget,
        snookerClearanceOrder,
        ballInHand,
        gameType,
        shoot,
        placeCueBall,
        restart: initGame,
        canShoot: !isMoving && !winner && !ballInHand,
        getValidTargetBallIds,
        activeRuleSet,
        setActiveRuleSet,
    };
}

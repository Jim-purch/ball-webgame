'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
    Ball,
    Spin,
    createEightBallBalls,
    createNineBallBalls,
    createSnookerBalls,
    updatePhysics,
    areBallsMoving,
    shootBall,
    respawnCueBall,
    ballsToBallStates,
    ballStatesToBalls,
} from '@/lib/physics';
import { GameState, BallState } from '@/lib/supabase';
import { calculateAIShot, getValidTargetBalls, AIDifficulty } from '@/lib/ai';

interface UseGameOptions {
    gameType: 'eight-ball' | 'nine-ball' | 'snooker';
    mode: 'local' | 'ai' | 'online';
    aiDifficulty?: AIDifficulty;
    onStateChange?: (state: GameState) => void;
    initialState?: GameState;
}

export function useGame({
    gameType,
    mode,
    aiDifficulty = 'medium',
    onStateChange,
    initialState,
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

    const animationRef = useRef<number | undefined>(undefined);
    const lastPocketedRef = useRef<Ball[]>([]);
    const firstHitBallRef = useRef<Ball | null>(null);
    const railContactRef = useRef<boolean>(false);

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
        lastPocketedRef.current = [];
    }, [gameType]);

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

    // Physics loop
    useEffect(() => {
        if (!isMoving) return;

        const update = () => {
            setBalls(prevBalls => {
                const result = updatePhysics(prevBalls);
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
                    setTimeout(() => handleTurnEnd(
                        newBalls,
                        lastPocketedRef.current,
                        firstHitBallRef.current,
                        railContactRef.current
                    ), 100);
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

        // Foul detection for 8-ball
        let isFoul = false;
        let foulReason = '';

        if (gameType === 'eight-ball') {
            // Foul 1: Cue ball pocketed (scratch)
            if (cueBallPocketed) {
                isFoul = true;
                foulReason = '白球入袋';
            }

            // Foul 2: No ball hit
            if (!firstHitBall && !isBreak) {
                isFoul = true;
                foulReason = '未击中任何球';
            }

            // Foul 3: Hit wrong ball first (after types assigned)
            if (playerType && firstHitBall && !isBreak) {
                const targetType = playerType === 'solids' ? 'solid' : 'stripe';
                const remainingOwnBalls = finalBalls.filter(b =>
                    b.type === targetType && !b.pocketed
                );

                // If player still has balls of their type, must hit them first
                if (remainingOwnBalls.length > 0) {
                    if (firstHitBall.type !== targetType && firstHitBall.type !== 'eight') {
                        isFoul = true;
                        foulReason = '先击中对方球';
                    }
                } else {
                    // All own balls pocketed, must hit 8-ball first
                    if (firstHitBall.type !== 'eight') {
                        isFoul = true;
                        foulReason = '应先击中8号球';
                    }
                }
            }

            // Foul 4: No rail contact after hit (unless ball pocketed)
            if (!hadRailContact && pocketedBalls.length === 0 && !isBreak) {
                isFoul = true;
                foulReason = '击球后无球碰边';
            }
        }

        // Handle 8-ball specific rules
        if (gameType === 'eight-ball') {
            if (eightBallPocketed) {
                // Check if player cleared their balls first
                if (playerType) {
                    const remainingBalls = finalBalls.filter(b =>
                        b.type === (playerType === 'solids' ? 'solid' : 'stripe') && !b.pocketed
                    );
                    if (remainingBalls.length === 0 && !cueBallPocketed && !isFoul) {
                        setWinner(currentPlayer);
                    } else {
                        setWinner(currentPlayer === 1 ? 2 : 1);
                    }
                } else {
                    setWinner(currentPlayer === 1 ? 2 : 1);
                }
                return;
            }

            // Assign ball types on first pocket after break
            if (!player1Type && !isBreak) {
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
        }

        // Handle 9-ball win condition
        if (gameType === 'nine-ball') {
            const nineBallPocketed = pocketedBalls.some(b => b.id === 9);
            if (nineBallPocketed && !cueBallPocketed) {
                setWinner(currentPlayer);
                return;
            }
        }

        // Handle snooker scoring
        if (gameType === 'snooker') {
            const pointsScored = pocketedBalls.reduce((sum, ball) => sum + (ball.value || 0), 0);
            if (currentPlayer === 1) {
                setPlayer1Score(prev => prev + pointsScored);
            } else {
                setPlayer2Score(prev => prev + pointsScored);
            }
        }

        // Track pocketed balls for scoreboard (exclude cue ball)
        const scorableBalls = pocketedBalls.filter(b => b.type !== 'cue');
        if (scorableBalls.length > 0) {
            if (currentPlayer === 1) {
                setPlayer1PocketedBalls(prev => [...prev, ...scorableBalls]);
            } else {
                setPlayer2PocketedBalls(prev => [...prev, ...scorableBalls]);
            }
        }

        // Respawn cue ball if pocketed
        if (cueBallPocketed) {
            setBalls(respawnCueBall(finalBalls));
        }

        // Determine if player keeps turn
        let keepTurn = false;

        if (gameType === 'eight-ball') {
            if (!playerType) {
                // Before ball type assignment
                // Valid pocket = any non-cue, non-8 ball
                const validPocket = pocketedBalls.some(b => b.type !== 'cue' && b.type !== 'eight');

                if (isBreak) {
                    // Break shot: keep turn if no foul (Chinese 8-ball rules)
                    // Even without pocketing, player continues if no foul
                    keepTurn = !isFoul;
                } else {
                    // After break but before type assignment
                    keepTurn = validPocket && !isFoul;
                }
            } else {
                // After ball type assignment
                const targetType = playerType === 'solids' ? 'solid' : 'stripe';
                const validPocket = pocketedBalls.some(b => b.type === targetType);
                keepTurn = validPocket && !isFoul;
            }
        } else if (gameType === 'nine-ball') {
            const validPocket = pocketedBalls.some(b => b.type !== 'cue');
            keepTurn = validPocket && !isFoul;
        } else {
            // Snooker
            const validPocket = pocketedBalls.some(b => b.type !== 'cue');
            keepTurn = validPocket && !isFoul;
        }

        // Switch turns if player doesn't keep turn
        if (!keepTurn) {
            setCurrentPlayer(prev => prev === 1 ? 2 : 1);
        }

        setIsBreak(false);
        lastPocketedRef.current = [];
        firstHitBallRef.current = null;
        railContactRef.current = false;
    }, [gameType, currentPlayer, player1Type, player2Type, isBreak]);

    const shoot = useCallback((angle: number, power: number, spin?: Spin) => {
        if (isMoving || winner) return;

        lastPocketedRef.current = [];
        firstHitBallRef.current = null;
        railContactRef.current = false;
        setBalls(prevBalls => shootBall(prevBalls, angle, power, spin));
        setIsMoving(true);
    }, [isMoving, winner]);

    // AI turn
    useEffect(() => {
        if (mode !== 'ai' || currentPlayer !== 2 || isMoving || winner) return;

        const timer = setTimeout(() => {
            const playerType = player2Type;
            const targetBalls = getValidTargetBalls(balls, playerType, gameType, isBreak);
            const shot = calculateAIShot(balls, targetBalls, aiDifficulty);
            shoot(shot.angle, shot.power);
        }, 1000); // Delay for natural feel

        return () => clearTimeout(timer);
    }, [mode, currentPlayer, isMoving, winner, balls, player2Type, gameType, isBreak, aiDifficulty, shoot]);

    // Sync state changes
    useEffect(() => {
        if (!onStateChange) return;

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
    }, [balls, currentPlayer, player1Type, player2Type, gameType, isBreak, winner, player1Score, player2Score, onStateChange]);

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
        shoot,
        restart: initGame,
        canShoot: !isMoving && !winner,
    };
}

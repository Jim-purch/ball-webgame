'use client';

import { useSearchParams, useRouter } from 'next/navigation';
import { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import dynamic from 'next/dynamic';
import { useGame } from '@/hooks/useGame';
import PowerBar from '@/components/PowerBar';
import PlayerInfo from '@/components/PlayerInfo';
import GameMenu from '@/components/GameMenu';
import WinnerModal from '@/components/WinnerModal';
import Scoreboard from '@/components/Scoreboard';
import SpinControl from '@/components/SpinControl';
import { RuleSelector } from '@/components/RuleSelector';
import { RuleSet, getDefaultRuleSet } from '@/lib/rules';
import { GameState, isSupabaseConfigured } from '@/lib/supabase';
import {
    getRoom,
    getPlayerId,
    subscribeToRoom,
    unsubscribeFromRoom,
    updateGameState,
    endGame,
} from '@/lib/multiplayer';

// Dynamically import PoolTable to avoid SSR issues with canvas
const PoolTable = dynamic(() => import('@/components/PoolTable'), {
    ssr: false,
    loading: () => (
        <div className="w-full max-w-[860px] aspect-[860/460] bg-gray-800 rounded-lg flex items-center justify-center">
            <span className="text-white animate-pulse">加载游戏...</span>
        </div>
    ),
});

function GameContent() {
    const searchParams = useSearchParams();
    const router = useRouter();

    const gameType = (searchParams.get('type') || 'eight-ball') as 'eight-ball' | 'nine-ball' | 'snooker';
    const mode = (searchParams.get('mode') || 'local') as 'local' | 'ai' | 'online';
    const roomId = searchParams.get('room');

    const [menuOpen, setMenuOpen] = useState(false);
    const [power, setPower] = useState(0.5);
    const [spin, setSpin] = useState({ x: 0, y: 0 });

    // Rule configuration state (skipped in online mode so both clients stay synchronized)
    const [ruleSet, setRuleSet] = useState<RuleSet | null>(null);
    const [isConfiguring, setIsConfiguring] = useState(mode !== 'online');

    // Online multiplayer state
    const [localPlayer, setLocalPlayer] = useState<1 | 2>(1);
    const [remoteState, setRemoteState] = useState<GameState | undefined>(undefined);
    const [onlineLoading, setOnlineLoading] = useState(mode === 'online' && isSupabaseConfigured && Boolean(roomId));
    const [onlineError, setOnlineError] = useState('');
    const lastSyncedStateRef = useRef<string>('');
    const roomReadyRef = useRef(false);

    // Initialize default rules on mount to avoid hydration mismatch
    useEffect(() => {
        if (!ruleSet) {
            setRuleSet(getDefaultRuleSet(gameType));
        }
    }, [gameType, ruleSet]);

    // Load and subscribe to online room state
    useEffect(() => {
        if (mode !== 'online' || !isSupabaseConfigured || !roomId) return;

        let isCancelled = false;

        const initRoom = async () => {
            setOnlineLoading(true);
            setOnlineError('');
            const room = await getRoom(roomId);
            if (isCancelled) return;

            if (!room) {
                setOnlineError('未找到该联机房间，可能已过期或不存在。');
                setOnlineLoading(false);
                return;
            }

            const playerId = getPlayerId();
            setLocalPlayer(room.host_id === playerId ? 1 : 2);

            if (room.game_state && room.game_state.balls?.length > 0) {
                lastSyncedStateRef.current = JSON.stringify(room.game_state);
                setRemoteState(room.game_state);
            }
            roomReadyRef.current = true;
            setOnlineLoading(false);
        };

        initRoom();

        const channel = subscribeToRoom(roomId, (incomingState) => {
            if (isCancelled || !incomingState?.balls?.length) return;
            const serialized = JSON.stringify(incomingState);
            if (serialized === lastSyncedStateRef.current) return;
            lastSyncedStateRef.current = serialized;
            setRemoteState(incomingState);
        });

        return () => {
            isCancelled = true;
            roomReadyRef.current = false;
            unsubscribeFromRoom(channel);
        };
    }, [mode, roomId]);

    const handleOnlineStateChange = useCallback((state: GameState) => {
        if (mode !== 'online' || !isSupabaseConfigured || !roomId || !roomReadyRef.current) return;

        const serialized = JSON.stringify(state);
        if (serialized === lastSyncedStateRef.current) return;
        lastSyncedStateRef.current = serialized;

        void updateGameState(roomId, state);
        if (state.winner) {
            void endGame(roomId, state.winner);
        }
    }, [mode, roomId]);

    const {
        balls,
        currentPlayer,
        player1Type,
        player2Type,
        winner,
        player1Score,
        player2Score,
        player1PocketedBalls,
        player2PocketedBalls,
        ballInHand,
        shoot,
        placeCueBall,
        restart,
        canShoot,
        getValidTargetBallIds,
    } = useGame({
        gameType,
        mode,
        aiDifficulty: 'medium',
        ruleSet: ruleSet || undefined,
        initialState: mode === 'online' ? remoteState : undefined,
        onStateChange: mode === 'online' ? handleOnlineStateChange : undefined,
    });

    const handleShoot = (angle: number, shotPower: number) => {
        setPower(0);
        shoot(angle, shotPower, spin);
    };

    const gameTypeNames = {
        'eight-ball': '8 球',
        'nine-ball': '9 球',
        'snooker': '斯诺克',
    };

    // Keyboard handler for ESC menu and arrow keys for spin control
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (!menuOpen) {
                    // Cancel any pending shot by resetting power
                    setPower(0.5);
                    setMenuOpen(true);
                }
                return;
            }

            // Arrow keys control the spin/hit point
            // Check if it's an arrow key first, then preventDefault immediately
            const arrowKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
            if (arrowKeys.includes(e.key)) {
                e.preventDefault(); // Prevent page scroll - must be called early
                e.stopPropagation(); // Stop event from bubbling

                const spinStep = 0.2;
                switch (e.key) {
                    case 'ArrowUp':
                        setSpin(prev => ({ ...prev, y: Math.min(1, prev.y + spinStep) }));
                        break;
                    case 'ArrowDown':
                        setSpin(prev => ({ ...prev, y: Math.max(-1, prev.y - spinStep) }));
                        break;
                    case 'ArrowLeft':
                        setSpin(prev => ({ ...prev, x: Math.max(-1, prev.x - spinStep) }));
                        break;
                    case 'ArrowRight':
                        setSpin(prev => ({ ...prev, x: Math.min(1, prev.x + spinStep) }));
                        break;
                }
            }
        };

        // Use capture: true to intercept the event before it bubbles
        window.addEventListener('keydown', handleKeyDown, { capture: true });
        return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
    }, [menuOpen]);

    const getBallTypeLabel = (type: 'solids' | 'stripes' | null) => {
        if (!type) return null;
        return type === 'solids' ? '实心球' : '条纹球';
    };

    // Graceful fallback if someone navigates directly to online mode without Supabase configured
    if (mode === 'online' && (!isSupabaseConfigured || !roomId || onlineError)) {
        return (
            <main className="min-h-screen flex flex-col items-center justify-center p-8">
                <div className="game-card max-w-md w-full text-center space-y-5">
                    <div className="text-4xl">{!isSupabaseConfigured ? '⚙️' : '🌐'}</div>
                    <h1 className="text-2xl font-bold">
                        {!isSupabaseConfigured ? '在线联机需要配置 Supabase' : '无法进入在线房间'}
                    </h1>
                    <p className="text-gray-400 text-sm leading-relaxed">
                        {!isSupabaseConfigured
                            ? '当前环境尚未配置 Supabase 环境变量。你可以立即体验无需配置的本地双人或 AI 对战模式。'
                            : onlineError || '缺少有效的房间参数，请先从联机大厅创建或加入房间。'}
                    </p>
                    <div className="space-y-3 pt-2">
                        <button
                            onClick={() => router.push(`/game?type=${gameType}&mode=ai`)}
                            className="btn-primary w-full"
                        >
                            🤖 立即开始 AI 对战
                        </button>
                        <button
                            onClick={() => router.push(`/game?type=${gameType}&mode=local`)}
                            className="btn-secondary w-full"
                        >
                            👥 立即开始本地双人
                        </button>
                        <button
                            onClick={() => router.push('/')}
                            className="w-full py-2 text-sm text-gray-400 hover:text-white transition-colors"
                        >
                            返回首页
                        </button>
                    </div>
                </div>
            </main>
        );
    }

    if (onlineLoading) {
        return (
            <main className="min-h-screen flex items-center justify-center">
                <span className="text-white animate-pulse text-xl">正在连接在线房间...</span>
            </main>
        );
    }

    // Determine if it's the local player's turn
    const isMyTurn =
        mode === 'online'
            ? currentPlayer === localPlayer
            : mode === 'ai'
                ? currentPlayer === 1
                : true;

    const player1Label = mode === 'online' ? (localPlayer === 1 ? '玩家 1 (你)' : '玩家 1 (对手)') : '玩家 1';
    const player2Label =
        mode === 'ai'
            ? 'AI 对手'
            : mode === 'online'
                ? (localPlayer === 2 ? '玩家 2 (你)' : '玩家 2 (对手)')
                : '玩家 2';

    return (
        <main className="min-h-screen flex flex-col items-center justify-center p-4 md:p-8">
            {/* Header */}
            <div className="w-full max-w-[900px] flex items-center justify-between mb-4">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => setMenuOpen(true)}
                        className="p-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
                    >
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                        </svg>
                    </button>
                    <h1 className="text-xl font-bold">{gameTypeNames[gameType]}</h1>
                </div>

                <div className="flex items-center gap-2">
                    <span className={`px-3 py-1 rounded-full text-sm ${mode === 'local' ? 'bg-green-600' : mode === 'ai' ? 'bg-purple-600' : 'bg-blue-600'
                        }`}>
                        {mode === 'local' ? '本地对战' : mode === 'ai' ? 'AI 对战' : '在线联机'}
                    </span>
                </div>
            </div>

            {/* Rule Selection Overlay */}
            {isConfiguring && ruleSet && (
                <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
                    <div className="w-full max-w-md max-h-[90vh] overflow-y-auto flex flex-col items-center py-2">
                        <div className="mb-4 text-2xl font-bold text-white text-center shrink-0">
                            {gameTypeNames[gameType]} - 选择规则
                        </div>

                        <RuleSelector
                            gameType={gameType}
                            currentRuleSetId={ruleSet.id}
                            onSelect={(newRuleSet) => setRuleSet(newRuleSet)}
                        />

                        <button
                            onClick={() => setIsConfiguring(false)}
                            className="mt-6 px-8 py-3 bg-green-600 hover:bg-green-500 text-white font-bold rounded-full text-lg shadow-lg hover:shadow-xl transition-all transform hover:scale-105 shrink-0"
                        >
                            开始游戏
                        </button>

                        <div className="mt-3 text-gray-400 text-sm shrink-0">
                            选择适合您的规则变体
                        </div>
                    </div>
                </div>
            )}

            {/* Player Info Row */}
            <div className="w-full max-w-[900px] flex justify-between mb-4">
                <PlayerInfo
                    playerNumber={1}
                    playerName={player1Label}
                    ballType={player1Type}
                    score={player1Score}
                    isCurrentTurn={currentPlayer === 1}
                />
                <PlayerInfo
                    playerNumber={2}
                    playerName={player2Label}
                    ballType={player2Type}
                    score={player2Score}
                    isCurrentTurn={currentPlayer === 2}
                    isAI={mode === 'ai'}
                />
            </div>

            {/* Game Table */}
            <div className="w-full max-w-[1100px] relative flex flex-col lg:flex-row items-center lg:items-start justify-center gap-4">
                <PoolTable
                    balls={balls}
                    onShoot={handleShoot}
                    onPowerChange={setPower}
                    canShoot={canShoot}
                    currentPlayer={currentPlayer}
                    isMyTurn={isMyTurn}
                    spin={spin}
                    power={power}
                    gameType={gameType}
                    ballInHand={ballInHand}
                    onPlaceCueBall={placeCueBall}
                    validTargetBalls={getValidTargetBallIds()}
                />
                <Scoreboard
                    player1PocketedBalls={player1PocketedBalls}
                    player2PocketedBalls={player2PocketedBalls}
                    player1Name={player1Label}
                    player2Name={player2Label}
                    isAI={mode === 'ai'}
                />
            </div>

            {/* Bottom HUD */}
            <div className="w-full max-w-[1100px] mt-4 flex flex-wrap items-center justify-between gap-4">
                <SpinControl
                    spin={spin}
                    onSpinChange={setSpin}
                    disabled={!canShoot || !isMyTurn}
                />

                <div className="flex items-center gap-4 flex-1">
                    {(player1Type || player2Type) && (
                        <div className="text-sm text-gray-400">
                            你的目标: <span className="text-white font-medium">
                                {getBallTypeLabel(currentPlayer === 1 ? player1Type : player2Type) || '未确定'}
                            </span>
                        </div>
                    )}
                </div>

                <PowerBar power={power} onPowerChange={setPower} disabled={!canShoot || !isMyTurn} />

                <button
                    onClick={() => setMenuOpen(true)}
                    className="btn-secondary px-4 py-2 text-sm"
                >
                    菜单
                </button>
            </div>

            {/* Instructions */}
            <div className="mt-6 text-center text-gray-500 text-sm">
                <p>🎯 移动鼠标瞄准 | 🖱️ 拖拽或滚轮调节力度(5%) | ⬆️⬇️⬅️➡️ 方向键调节击球点 | ⌨️ ESC打开菜单 | 🚫 右键取消击球</p>
            </div>

            {/* Modals */}
            <GameMenu
                isOpen={menuOpen}
                onClose={() => setMenuOpen(false)}
                onRestart={() => {
                    restart();
                    setMenuOpen(false);
                }}
                onQuit={() => router.push('/')}
                gameType={gameType}
            />

            {winner && (
                <WinnerModal
                    winner={winner}
                    player1Name={player1Label}
                    player2Name={player2Label}
                    onPlayAgain={restart}
                    onQuit={() => router.push('/')}
                />
            )}
        </main>
    );
}

export default function GamePage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center">
                <span className="text-white animate-pulse text-xl">加载中...</span>
            </div>
        }>
            <GameContent />
        </Suspense>
    );
}

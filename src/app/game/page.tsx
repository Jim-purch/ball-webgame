'use client';

import { useSearchParams, useRouter } from 'next/navigation';
import { useState, useEffect, Suspense } from 'react';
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

// Dynamically import PoolTable to avoid SSR issues with canvas
const PoolTable = dynamic(() => import('@/components/PoolTable'), {
    ssr: false,
    loading: () => (
        <div className="w-[860px] h-[460px] bg-gray-800 rounded-lg flex items-center justify-center">
            <span className="text-white animate-pulse">加载游戏...</span>
        </div>
    ),
});

function GameContent() {
    const searchParams = useSearchParams();
    const router = useRouter();

    const gameType = (searchParams.get('type') || 'eight-ball') as 'eight-ball' | 'nine-ball' | 'snooker';
    const mode = (searchParams.get('mode') || 'local') as 'local' | 'ai' | 'online';

    const [menuOpen, setMenuOpen] = useState(false);
    const [power, setPower] = useState(0.5);
    const [spin, setSpin] = useState({ x: 0, y: 0 });

    // Rule configuration state
    const [ruleSet, setRuleSet] = useState<RuleSet | null>(null);
    const [isConfiguring, setIsConfiguring] = useState(true);

    // Initialize default rules on mount to avoid hydration mismatch
    useEffect(() => {
        if (!ruleSet) {
            setRuleSet(getDefaultRuleSet(gameType));
        }
    }, [gameType, ruleSet]);

    const {
        balls,
        currentPlayer,
        player1Type,
        player2Type,
        winner,
        player1Score,
        player2Score,
        isMoving,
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

    // Determine if it's player's turn in AI mode
    const isMyTurn = mode === 'ai' ? currentPlayer === 1 : true;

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
                <div className="fixed inset-0 z-50 bg-black/80 flex flex-col items-center justify-center p-4">
                    <div className="mb-6 text-2xl font-bold text-white">
                        {gameTypeNames[gameType]} - 选择规则
                    </div>

                    <RuleSelector
                        gameType={gameType}
                        currentRuleSetId={ruleSet.id}
                        onSelect={(newRuleSet) => setRuleSet(newRuleSet)}
                    />

                    <button
                        onClick={() => setIsConfiguring(false)}
                        className="mt-8 px-8 py-3 bg-green-600 hover:bg-green-500 text-white font-bold rounded-full text-lg shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
                    >
                        开始游戏
                    </button>

                    <div className="mt-4 text-gray-400 text-sm">
                        选择适合您的规则变体
                    </div>
                </div>
            )}

            {/* Player Info Row */}
            <div className="w-full max-w-[900px] flex justify-between mb-4">
                <PlayerInfo
                    playerNumber={1}
                    playerName="玩家 1"
                    ballType={player1Type}
                    score={player1Score}
                    isCurrentTurn={currentPlayer === 1}
                />
                <PlayerInfo
                    playerNumber={2}
                    playerName={mode === 'ai' ? 'AI 对手' : '玩家 2'}
                    ballType={player2Type}
                    score={player2Score}
                    isCurrentTurn={currentPlayer === 2}
                    isAI={mode === 'ai'}
                />
            </div>

            {/* Game Table */}
            <div className="relative flex gap-4">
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
                    player1Name="玩家 1"
                    player2Name={mode === 'ai' ? 'AI 对手' : '玩家 2'}
                    isAI={mode === 'ai'}
                />
            </div>

            {/* Bottom HUD */}
            <div className="w-full max-w-[1100px] mt-4 flex items-center justify-between gap-4">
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
                    player1Name="玩家 1"
                    player2Name={mode === 'ai' ? 'AI 对手' : '玩家 2'}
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

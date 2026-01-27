'use client';

interface PlayerInfoProps {
    playerNumber: 1 | 2;
    playerName: string;
    ballType: 'solids' | 'stripes' | null;
    score: number;
    isCurrentTurn: boolean;
    isAI?: boolean;
}

export default function PlayerInfo({
    playerNumber,
    playerName,
    ballType,
    score,
    isCurrentTurn,
    isAI = false,
}: PlayerInfoProps) {
    return (
        <div
            className={`
        flex items-center gap-3 px-4 py-2 rounded-lg transition-all duration-300
        ${isCurrentTurn
                    ? 'bg-gradient-to-r from-blue-600 to-blue-700 shadow-lg shadow-blue-500/30 scale-105'
                    : 'bg-gray-700/60'
                }
      `}
        >
            {/* Avatar */}
            <div className={`
        w-10 h-10 rounded-full flex items-center justify-center text-lg font-bold
        ${isAI ? 'bg-purple-500' : playerNumber === 1 ? 'bg-green-500' : 'bg-orange-500'}
      `}>
                {isAI ? '🤖' : playerNumber === 1 ? 'P1' : 'P2'}
            </div>

            {/* Info */}
            <div className="flex flex-col">
                <span className="text-white font-semibold text-sm">{playerName}</span>
                <div className="flex items-center gap-2">
                    {ballType && (
                        <span className="text-xs text-gray-300">
                            {ballType === 'solids' ? '● 实心' : '◐ 条纹'}
                        </span>
                    )}
                    {score > 0 && (
                        <span className="text-xs text-yellow-400">得分: {score}</span>
                    )}
                </div>
            </div>

            {/* Turn indicator */}
            {isCurrentTurn && (
                <div className="ml-auto flex items-center gap-1">
                    <span className="relative flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
                    </span>
                    <span className="text-green-400 text-xs font-medium">回合</span>
                </div>
            )}
        </div>
    );
}

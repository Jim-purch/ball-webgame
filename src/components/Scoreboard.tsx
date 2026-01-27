'use client';

import { Ball } from '@/lib/physics';

interface ScoreboardProps {
    player1PocketedBalls: Ball[];
    player2PocketedBalls: Ball[];
    player1Name: string;
    player2Name: string;
    isAI?: boolean;
}

export default function Scoreboard({
    player1PocketedBalls,
    player2PocketedBalls,
    player1Name,
    player2Name,
    isAI = false,
}: ScoreboardProps) {
    const renderBalls = (balls: Ball[]) => {
        // Deduplicate balls by ID
        const uniqueBalls = balls.filter((ball, index, self) =>
            index === self.findIndex(b => b.id === ball.id)
        );

        if (uniqueBalls.length === 0) {
            return <span className="text-gray-500 text-xs">暂无进球</span>;
        }
        return (
            <div className="flex flex-wrap gap-1 max-w-[160px]">
                {uniqueBalls.map((ball) => (
                    <div
                        key={ball.id}
                        className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shadow-md flex-shrink-0"
                        style={{
                            background: ball.type === 'stripe'
                                ? `linear-gradient(180deg, white 30%, ${ball.color} 30%, ${ball.color} 70%, white 70%)`
                                : ball.color,
                            color: ball.color === '#000000' || ball.type === 'stripe' ? '#fff' : '#000',
                            border: ball.color === '#ffffff' ? '1px solid #ccc' : 'none',
                        }}
                        title={`${ball.id}号球`}
                    >
                        {ball.id > 0 && ball.id <= 15 ? ball.id : ''}
                    </div>
                ))}
            </div>
        );
    };

    return (
        <div className="bg-gray-800/80 backdrop-blur-sm rounded-xl p-4 min-w-[200px]">
            <h3 className="text-white text-sm font-semibold mb-3 text-center border-b border-gray-700 pb-2">
                📊 进球记录
            </h3>

            {/* Player 1 */}
            <div className="mb-3">
                <div className="flex items-center gap-2 mb-1">
                    <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center text-xs font-bold">
                        P1
                    </div>
                    <span className="text-white text-sm font-medium">{player1Name}</span>
                    <span className="text-yellow-400 text-xs ml-auto">
                        {player1PocketedBalls.length} 球
                    </span>
                </div>
                <div className="ml-8">{renderBalls(player1PocketedBalls)}</div>
            </div>

            {/* Player 2 / AI */}
            <div>
                <div className="flex items-center gap-2 mb-1">
                    <div className={`w-6 h-6 rounded-full ${isAI ? 'bg-purple-500' : 'bg-orange-500'} flex items-center justify-center text-xs font-bold`}>
                        {isAI ? '🤖' : 'P2'}
                    </div>
                    <span className="text-white text-sm font-medium">{player2Name}</span>
                    <span className="text-yellow-400 text-xs ml-auto">
                        {player2PocketedBalls.length} 球
                    </span>
                </div>
                <div className="ml-8">{renderBalls(player2PocketedBalls)}</div>
            </div>
        </div>
    );
}

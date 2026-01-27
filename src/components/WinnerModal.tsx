'use client';

interface WinnerModalProps {
    winner: 1 | 2;
    player1Name: string;
    player2Name: string;
    onPlayAgain: () => void;
    onQuit: () => void;
}

export default function WinnerModal({
    winner,
    player1Name,
    player2Name,
    onPlayAgain,
    onQuit,
}: WinnerModalProps) {
    const winnerName = winner === 1 ? player1Name : player2Name;

    return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50">
            <div className="bg-gradient-to-br from-gray-800 to-gray-900 rounded-2xl p-8 shadow-2xl border border-gray-700 text-center">
                {/* Trophy */}
                <div className="text-6xl mb-4 animate-bounce">🏆</div>

                {/* Winner text */}
                <h2 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-yellow-600 mb-2">
                    胜利！
                </h2>
                <p className="text-xl text-white mb-6">
                    <span className="font-bold text-green-400">{winnerName}</span> 赢得了比赛！
                </p>

                {/* Confetti animation placeholder */}
                <div className="flex justify-center gap-2 mb-6">
                    {['🎉', '🎊', '⭐', '🎊', '🎉'].map((emoji, i) => (
                        <span
                            key={i}
                            className="text-2xl animate-pulse"
                            style={{ animationDelay: `${i * 0.1}s` }}
                        >
                            {emoji}
                        </span>
                    ))}
                </div>

                {/* Buttons */}
                <div className="flex gap-3 justify-center">
                    <button
                        onClick={onPlayAgain}
                        className="px-6 py-3 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white font-semibold rounded-lg transition-all duration-200 shadow-lg hover:shadow-green-500/30"
                    >
                        再来一局
                    </button>
                    <button
                        onClick={onQuit}
                        className="px-6 py-3 bg-gradient-to-r from-gray-600 to-gray-700 hover:from-gray-700 hover:to-gray-800 text-white font-semibold rounded-lg transition-all duration-200"
                    >
                        返回主页
                    </button>
                </div>
            </div>
        </div>
    );
}

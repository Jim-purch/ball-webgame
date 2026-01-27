'use client';

import { useState } from 'react';

interface GameMenuProps {
    isOpen: boolean;
    onClose: () => void;
    onRestart: () => void;
    onQuit: () => void;
    gameType: 'eight-ball' | 'nine-ball' | 'snooker';
}

export default function GameMenu({
    isOpen,
    onClose,
    onRestart,
    onQuit,
    gameType,
}: GameMenuProps) {
    if (!isOpen) return null;

    const gameNames = {
        'eight-ball': '8 球',
        'nine-ball': '9 球',
        'snooker': '斯诺克',
    };

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
            <div className="bg-gradient-to-br from-gray-800 to-gray-900 rounded-2xl p-8 shadow-2xl border border-gray-700 w-80">
                <h2 className="text-2xl font-bold text-white text-center mb-2">游戏菜单</h2>
                <p className="text-gray-400 text-center mb-6">{gameNames[gameType]}</p>

                <div className="space-y-3">
                    <button
                        onClick={onClose}
                        className="w-full py-3 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white font-semibold rounded-lg transition-all duration-200 shadow-lg hover:shadow-green-500/30"
                    >
                        继续游戏
                    </button>

                    <button
                        onClick={onRestart}
                        className="w-full py-3 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-semibold rounded-lg transition-all duration-200 shadow-lg hover:shadow-blue-500/30"
                    >
                        重新开始
                    </button>

                    <button
                        onClick={onQuit}
                        className="w-full py-3 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white font-semibold rounded-lg transition-all duration-200 shadow-lg hover:shadow-red-500/30"
                    >
                        退出游戏
                    </button>
                </div>
            </div>
        </div>
    );
}

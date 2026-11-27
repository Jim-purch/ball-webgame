'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/supabase';

type GameType = 'eight-ball' | 'nine-ball' | 'snooker';
type GameMode = 'local' | 'ai' | 'online';

export default function Home() {
  const router = useRouter();
  const [selectedType, setSelectedType] = useState<GameType>('eight-ball');
  const [showModeSelect, setShowModeSelect] = useState(false);

  const gameTypes = [
    {
      id: 'eight-ball' as GameType,
      name: '8 球',
      description: '经典美式8球台球，先击落自己的球组后打入黑8获胜',
      icon: '🎱',
      color: 'from-blue-500 to-blue-700',
    },
    {
      id: 'nine-ball' as GameType,
      name: '9 球',
      description: '必须按顺序击球，击入9号球者获胜',
      icon: '9️⃣',
      color: 'from-yellow-500 to-orange-600',
    },
    {
      id: 'snooker' as GameType,
      name: '斯诺克',
      description: '英式斯诺克，红球与彩球交替击打，得分最高者获胜',
      icon: '🔴',
      color: 'from-red-500 to-red-700',
    },
  ];

  const gameModes = [
    {
      id: 'local' as GameMode,
      name: '本地双人',
      description: '和朋友在同一台设备上对战',
      icon: '👥',
      color: 'from-green-500 to-green-700',
      requiresSupabase: false,
    },
    {
      id: 'ai' as GameMode,
      name: 'AI 对战',
      description: '挑战电脑AI对手',
      icon: '🤖',
      color: 'from-purple-500 to-purple-700',
      requiresSupabase: false,
    },
    {
      id: 'online' as GameMode,
      name: '在线联机',
      description: isSupabaseConfigured
        ? '和全球玩家实时对战'
        : '需要配置 Supabase 环境变量（点击查看配置说明）',
      icon: '🌐',
      color: 'from-blue-500 to-cyan-600',
      requiresSupabase: true,
    },
  ];

  const handleTypeSelect = (type: GameType) => {
    setSelectedType(type);
    setShowModeSelect(true);
  };

  const handleModeSelect = (mode: GameMode) => {
    if (mode === 'online') {
      router.push(`/lobby?type=${selectedType}`);
    } else {
      router.push(`/game?type=${selectedType}&mode=${mode}`);
    }
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-8">
      {/* Header */}
      <div className="text-center mb-12">
        <h1 className="text-5xl font-bold mb-4 bg-gradient-to-r from-blue-400 via-green-400 to-yellow-400 bg-clip-text text-transparent animate-float">
          🎱 台球大师
        </h1>
        <p className="text-gray-400 text-lg">选择游戏类型开始你的台球之旅</p>
      </div>

      {!showModeSelect ? (
        /* Game Type Selection */
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl w-full">
          {gameTypes.map((type) => (
            <button
              key={type.id}
              onClick={() => handleTypeSelect(type.id)}
              className="mode-card text-left group"
            >
              <div className="text-5xl mb-4 transform transition-transform group-hover:scale-110">
                {type.icon}
              </div>
              <h3 className={`text-2xl font-bold mb-2 bg-gradient-to-r ${type.color} bg-clip-text text-transparent`}>
                {type.name}
              </h3>
              <p className="text-gray-400 text-sm leading-relaxed">
                {type.description}
              </p>
              <div className="mt-4 flex items-center text-blue-400 text-sm font-medium group-hover:translate-x-2 transition-transform">
                选择此游戏
                <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </button>
          ))}
        </div>
      ) : (
        /* Game Mode Selection */
        <div className="w-full max-w-4xl">
          <button
            onClick={() => setShowModeSelect(false)}
            className="flex items-center text-gray-400 hover:text-white mb-6 transition-colors"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            返回选择游戏类型
          </button>

          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold mb-2">
              {gameTypes.find(t => t.id === selectedType)?.icon}{' '}
              {gameTypes.find(t => t.id === selectedType)?.name}
            </h2>
            <p className="text-gray-400">选择游戏模式</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {gameModes.map((mode) => {
              const needsConfig = mode.requiresSupabase && !isSupabaseConfigured;
              return (
                <button
                  key={mode.id}
                  onClick={() => handleModeSelect(mode.id)}
                  className={`mode-card text-left group ${needsConfig ? 'opacity-80' : ''}`}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="text-5xl transform transition-transform group-hover:scale-110">
                      {mode.icon}
                    </div>
                    {needsConfig && (
                      <span className="px-2.5 py-1 text-xs rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        需配置 Supabase
                      </span>
                    )}
                  </div>
                  <h3 className={`text-2xl font-bold mb-2 bg-gradient-to-r ${mode.color} bg-clip-text text-transparent`}>
                    {mode.name}
                  </h3>
                  <p className="text-gray-400 text-sm leading-relaxed">
                    {mode.description}
                  </p>
                  <div className="mt-4 flex items-center text-blue-400 text-sm font-medium group-hover:translate-x-2 transition-transform">
                    {needsConfig ? '查看配置说明' : '开始游戏'}
                    <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </button>
              );
            })}
          </div>

          {!isSupabaseConfigured && (
            <div className="mt-6 p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-center text-sm text-amber-200">
              当前未配置 Supabase 环境变量：<strong>本地双人</strong>与<strong>AI 对战</strong>可直接畅玩；如需开启在线联机，请在环境变量中配置 Supabase。
            </div>
          )}
        </div>
      )}

      {/* Footer */}
      <footer className="mt-16 text-center text-gray-500 text-sm">
        <p>使用鼠标瞄准和拖拽击球 | 支持 Vercel 零配置部署</p>
      </footer>
    </main>
  );
}

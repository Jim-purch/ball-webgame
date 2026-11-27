'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
    createRoom,
    joinRoom,
    getPlayerId,
    subscribeToRoomRecord,
    unsubscribeFromRoom,
} from '@/lib/multiplayer';
import { createInitialGameState } from '@/lib/physics';
import { isSupabaseConfigured } from '@/lib/supabase';

function LobbyContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const gameType = (searchParams.get('type') || 'eight-ball') as 'eight-ball' | 'nine-ball' | 'snooker';

    const [mode, setMode] = useState<'create' | 'join'>('create');
    const [roomCode, setRoomCode] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [createdRoomId, setCreatedRoomId] = useState<string | null>(null);
    const [createdRoomCode, setCreatedRoomCode] = useState('');
    const [waitingForPlayer, setWaitingForPlayer] = useState(false);
    const [copied, setCopied] = useState(false);

    const gameTypeNames = {
        'eight-ball': '8 球',
        'nine-ball': '9 球',
        'snooker': '斯诺克',
    };

    // Manage room waiting lifecycle cleanly via Supabase Realtime + API polling fallback
    useEffect(() => {
        if (!waitingForPlayer || !createdRoomId || !isSupabaseConfigured) return;

        let isCancelled = false;
        let hasNavigated = false;

        const navigateToGame = () => {
            if (isCancelled || hasNavigated) return;
            hasNavigated = true;
            router.push(`/game?type=${gameType}&mode=online&room=${createdRoomId}`);
        };

        // 1. Primary: Supabase Realtime subscription for instant opponent join detection
        const channel = subscribeToRoomRecord(createdRoomId, (updatedRoom) => {
            if (updatedRoom.guest_id || updatedRoom.status === 'playing') {
                navigateToGame();
            }
        });

        // 2. Fallback: Poll /api/room/[id] in case Realtime connection is delayed
        const pollRoom = async () => {
            try {
                const response = await fetch(`/api/room/${createdRoomId}`, { cache: 'no-store' });
                if (!response.ok || isCancelled) return;
                const data = await response.json();
                if (data.guest_id || data.status === 'playing') {
                    navigateToGame();
                }
            } catch (err) {
                console.error('Error polling room status:', err);
            }
        };

        const pollInterval = setInterval(pollRoom, 2000);

        return () => {
            isCancelled = true;
            clearInterval(pollInterval);
            unsubscribeFromRoom(channel);
        };
    }, [waitingForPlayer, createdRoomId, gameType, router]);

    const handleCreateRoom = async () => {
        if (!isSupabaseConfigured) {
            setError('未配置 Supabase 环境变量，无法创建在线房间');
            return;
        }

        setLoading(true);
        setError('');

        try {
            const playerId = getPlayerId();
            const initialState = createInitialGameState(gameType);
            const room = await createRoom(playerId, initialState);

            if (room) {
                setCreatedRoomId(room.id);
                setCreatedRoomCode(room.room_code);
                setWaitingForPlayer(true);
            } else {
                setError('创建房间失败，请检查 Supabase 配置后重试');
            }
        } catch (err) {
            setError('创建房间时出错');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleJoinRoom = async () => {
        if (!isSupabaseConfigured) {
            setError('未配置 Supabase 环境变量，无法加入在线房间');
            return;
        }

        if (!roomCode.trim()) {
            setError('请输入房间代码');
            return;
        }

        setLoading(true);
        setError('');

        try {
            const playerId = getPlayerId();
            const room = await joinRoom(roomCode.toUpperCase(), playerId);

            if (room) {
                const targetGameType = room.game_state?.gameType || gameType;
                router.push(`/game?type=${targetGameType}&mode=online&room=${room.id}`);
            } else {
                setError('未找到房间或房间已满');
            }
        } catch (err) {
            setError('加入房间时出错');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const copyRoomCode = async () => {
        try {
            await navigator.clipboard.writeText(createdRoomCode);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            console.error('Failed to copy room code:', err);
        }
    };

    return (
        <main className="min-h-screen flex flex-col items-center justify-center p-8">
            <div className="max-w-md w-full">
                {/* Header */}
                <div className="text-center mb-8">
                    <button
                        onClick={() => router.push('/')}
                        className="flex items-center text-gray-400 hover:text-white mb-4 transition-colors mx-auto"
                    >
                        <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                        </svg>
                        返回首页
                    </button>
                    <h1 className="text-3xl font-bold mb-2">🌐 在线联机</h1>
                    <p className="text-gray-400">{gameTypeNames[gameType]}</p>
                </div>

                {!isSupabaseConfigured ? (
                    <div className="game-card text-center space-y-5">
                        <div className="text-4xl">⚙️</div>
                        <div>
                            <h2 className="text-xl font-bold mb-2">在线联机需要配置 Supabase</h2>
                            <p className="text-gray-400 text-sm leading-relaxed">
                                当前演示环境尚未配置 <code className="px-1.5 py-0.5 bg-gray-800 rounded text-blue-300">NEXT_PUBLIC_SUPABASE_URL</code> 与{' '}
                                <code className="px-1.5 py-0.5 bg-gray-800 rounded text-blue-300">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>。
                                配置完成后并执行 <code className="px-1.5 py-0.5 bg-gray-800 rounded text-green-300">supabase/schema.sql</code> 即可开启实时联机对战。
                            </p>
                        </div>

                        <div className="pt-2 space-y-3">
                            <p className="text-xs text-gray-400">无需配置，立即畅玩离线模式：</p>
                            <button
                                onClick={() => router.push(`/game?type=${gameType}&mode=ai`)}
                                className="btn-primary w-full"
                            >
                                🤖 立即开始 AI 对战（{gameTypeNames[gameType]}）
                            </button>
                            <button
                                onClick={() => router.push(`/game?type=${gameType}&mode=local`)}
                                className="btn-secondary w-full"
                            >
                                👥 立即开始本地双人（{gameTypeNames[gameType]}）
                            </button>
                        </div>
                    </div>
                ) : waitingForPlayer ? (
                    /* Waiting for opponent */
                    <div className="game-card text-center">
                        <div className="text-4xl mb-4 animate-pulse">⏳</div>
                        <h2 className="text-xl font-bold mb-4">等待对手加入...</h2>
                        <p className="text-gray-400 mb-6">将以下房间代码分享给你的朋友</p>

                        <div className="flex items-center justify-center gap-2 mb-2">
                            <span className="text-3xl font-mono font-bold text-blue-400 tracking-widest">
                                {createdRoomCode}
                            </span>
                            <button
                                onClick={copyRoomCode}
                                className="p-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
                                title="复制代码"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                </svg>
                            </button>
                        </div>

                        <p className="text-xs text-green-400 h-5 mb-4">
                            {copied ? '已复制到剪贴板!' : ''}
                        </p>

                        <button
                            onClick={() => {
                                setWaitingForPlayer(false);
                                setCreatedRoomId(null);
                                setCreatedRoomCode('');
                            }}
                            className="btn-secondary"
                        >
                            取消
                        </button>
                    </div>
                ) : (
                    <>
                        {/* Mode Tabs */}
                        <div className="flex mb-6 bg-gray-800 rounded-lg p-1">
                            <button
                                onClick={() => {
                                    setMode('create');
                                    setError('');
                                }}
                                className={`flex-1 py-2 rounded-md transition-all ${mode === 'create'
                                    ? 'bg-blue-600 text-white'
                                    : 'text-gray-400 hover:text-white'
                                    }`}
                            >
                                创建房间
                            </button>
                            <button
                                onClick={() => {
                                    setMode('join');
                                    setError('');
                                }}
                                className={`flex-1 py-2 rounded-md transition-all ${mode === 'join'
                                    ? 'bg-blue-600 text-white'
                                    : 'text-gray-400 hover:text-white'
                                    }`}
                            >
                                加入房间
                            </button>
                        </div>

                        {/* Content */}
                        <div className="game-card">
                            {mode === 'create' ? (
                                <div className="text-center">
                                    <div className="text-4xl mb-4">🏠</div>
                                    <h2 className="text-xl font-bold mb-2">创建新房间</h2>
                                    <p className="text-gray-400 mb-6">
                                        创建一个房间并邀请朋友加入
                                    </p>
                                    <button
                                        onClick={handleCreateRoom}
                                        disabled={loading}
                                        className="btn-primary w-full disabled:opacity-50"
                                    >
                                        {loading ? '创建中...' : '创建房间'}
                                    </button>
                                </div>
                            ) : (
                                <div>
                                    <div className="text-center">
                                        <div className="text-4xl mb-4">🚪</div>
                                        <h2 className="text-xl font-bold mb-2">加入房间</h2>
                                        <p className="text-gray-400 mb-6">
                                            输入房间代码加入游戏
                                        </p>
                                    </div>

                                    <input
                                        type="text"
                                        value={roomCode}
                                        onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                                        placeholder="输入 6 位房间代码"
                                        maxLength={6}
                                        className="text-center text-2xl font-mono tracking-widest uppercase mb-4"
                                    />

                                    <button
                                        onClick={handleJoinRoom}
                                        disabled={loading || roomCode.length !== 6}
                                        className="btn-primary w-full disabled:opacity-50"
                                    >
                                        {loading ? '加入中...' : '加入房间'}
                                    </button>
                                </div>
                            )}

                            {error && (
                                <p className="text-red-400 text-center mt-4 text-sm">{error}</p>
                            )}
                        </div>
                    </>
                )}
            </div>
        </main>
    );
}

export default function LobbyPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center">
                <span className="text-white animate-pulse text-xl">加载中...</span>
            </div>
        }>
            <LobbyContent />
        </Suspense>
    );
}

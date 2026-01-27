'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { createRoom, joinRoom, getPlayerId } from '@/lib/multiplayer';
import { createInitialGameState } from '@/lib/physics';

function LobbyContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const gameType = (searchParams.get('type') || 'eight-ball') as 'eight-ball' | 'nine-ball' | 'snooker';

    const [mode, setMode] = useState<'create' | 'join'>('create');
    const [roomCode, setRoomCode] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [createdRoomCode, setCreatedRoomCode] = useState('');
    const [waitingForPlayer, setWaitingForPlayer] = useState(false);

    const gameTypeNames = {
        'eight-ball': '8 球',
        'nine-ball': '9 球',
        'snooker': '斯诺克',
    };

    const handleCreateRoom = async () => {
        setLoading(true);
        setError('');

        try {
            const playerId = getPlayerId();
            const initialState = createInitialGameState(gameType);
            const room = await createRoom(playerId, initialState);

            if (room) {
                setCreatedRoomCode(room.room_code);
                setWaitingForPlayer(true);

                // Start polling for guest
                const pollInterval = setInterval(async () => {
                    const response = await fetch(`/api/room/${room.id}`);
                    if (response.ok) {
                        const data = await response.json();
                        if (data.guest_id) {
                            clearInterval(pollInterval);
                            router.push(`/game?type=${gameType}&mode=online&room=${room.id}`);
                        }
                    }
                }, 2000);

                // Cleanup on unmount
                return () => clearInterval(pollInterval);
            } else {
                setError('创建房间失败，请重试');
            }
        } catch (err) {
            setError('创建房间时出错');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleJoinRoom = async () => {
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
                router.push(`/game?type=${gameType}&mode=online&room=${room.id}`);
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

    const copyRoomCode = () => {
        navigator.clipboard.writeText(createdRoomCode);
    };

    return (
        <main className="min-h-screen flex flex-col items-center justify-center p-8">
            <div className="max-w-md w-full">
                {/* Header */}
                <div className="text-center mb-8">
                    <button
                        onClick={() => router.back()}
                        className="flex items-center text-gray-400 hover:text-white mb-4 transition-colors mx-auto"
                    >
                        <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                        </svg>
                        返回
                    </button>
                    <h1 className="text-3xl font-bold mb-2">🌐 在线联机</h1>
                    <p className="text-gray-400">{gameTypeNames[gameType]}</p>
                </div>

                {waitingForPlayer ? (
                    /* Waiting for opponent */
                    <div className="game-card text-center">
                        <div className="text-4xl mb-4 animate-pulse">⏳</div>
                        <h2 className="text-xl font-bold mb-4">等待对手加入...</h2>
                        <p className="text-gray-400 mb-6">将以下房间代码分享给你的朋友</p>

                        <div className="flex items-center justify-center gap-2 mb-6">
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

                        <button
                            onClick={() => {
                                setWaitingForPlayer(false);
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
                                onClick={() => setMode('create')}
                                className={`flex-1 py-2 rounded-md transition-all ${mode === 'create'
                                        ? 'bg-blue-600 text-white'
                                        : 'text-gray-400 hover:text-white'
                                    }`}
                            >
                                创建房间
                            </button>
                            <button
                                onClick={() => setMode('join')}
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

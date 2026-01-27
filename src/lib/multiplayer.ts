import { supabase, GameRoom, GameState } from './supabase';
import { v4 as uuidv4 } from 'uuid';
import { RealtimeChannel } from '@supabase/supabase-js';

export function generateRoomCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}

export async function createRoom(hostId: string, initialState: GameState): Promise<GameRoom | null> {
    const roomCode = generateRoomCode();

    const { data, error } = await supabase
        .from('game_rooms')
        .insert({
            room_code: roomCode,
            host_id: hostId,
            game_state: initialState,
            status: 'waiting',
        })
        .select()
        .single();

    if (error) {
        console.error('Error creating room:', error);
        return null;
    }

    return data as GameRoom;
}

export async function joinRoom(roomCode: string, guestId: string): Promise<GameRoom | null> {
    // First find the room
    const { data: room, error: findError } = await supabase
        .from('game_rooms')
        .select()
        .eq('room_code', roomCode.toUpperCase())
        .eq('status', 'waiting')
        .single();

    if (findError || !room) {
        console.error('Error finding room:', findError);
        return null;
    }

    // Update room with guest
    const { data, error } = await supabase
        .from('game_rooms')
        .update({
            guest_id: guestId,
            status: 'playing',
        })
        .eq('id', room.id)
        .select()
        .single();

    if (error) {
        console.error('Error joining room:', error);
        return null;
    }

    return data as GameRoom;
}

export async function updateGameState(roomId: string, gameState: GameState): Promise<boolean> {
    const { error } = await supabase
        .from('game_rooms')
        .update({ game_state: gameState })
        .eq('id', roomId);

    if (error) {
        console.error('Error updating game state:', error);
        return false;
    }

    return true;
}

export async function getRoom(roomId: string): Promise<GameRoom | null> {
    const { data, error } = await supabase
        .from('game_rooms')
        .select()
        .eq('id', roomId)
        .single();

    if (error) {
        console.error('Error getting room:', error);
        return null;
    }

    return data as GameRoom;
}

export function subscribeToRoom(
    roomId: string,
    onUpdate: (gameState: GameState) => void
): RealtimeChannel {
    const channel = supabase
        .channel(`room:${roomId}`)
        .on(
            'postgres_changes',
            {
                event: 'UPDATE',
                schema: 'public',
                table: 'game_rooms',
                filter: `id=eq.${roomId}`,
            },
            (payload) => {
                const newState = (payload.new as GameRoom).game_state;
                onUpdate(newState);
            }
        )
        .subscribe();

    return channel;
}

export function unsubscribeFromRoom(channel: RealtimeChannel): void {
    supabase.removeChannel(channel);
}

export function getPlayerId(): string {
    if (typeof window === 'undefined') return '';

    let playerId = localStorage.getItem('playerId');
    if (!playerId) {
        playerId = uuidv4();
        localStorage.setItem('playerId', playerId);
    }
    return playerId;
}

export async function endGame(roomId: string, winner: 1 | 2): Promise<boolean> {
    const { error } = await supabase
        .from('game_rooms')
        .update({ status: 'finished' })
        .eq('id', roomId);

    if (error) {
        console.error('Error ending game:', error);
        return false;
    }

    return true;
}

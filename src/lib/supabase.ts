import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export type GameRoom = {
  id: string;
  room_code: string;
  host_id: string;
  guest_id: string | null;
  game_state: GameState;
  status: 'waiting' | 'playing' | 'finished';
  created_at: string;
};

export type GameState = {
  balls: BallState[];
  currentPlayer: 1 | 2;
  player1Type: 'solids' | 'stripes' | null;
  player2Type: 'solids' | 'stripes' | null;
  gameType: 'eight-ball' | 'nine-ball' | 'snooker';
  isBreak: boolean;
  winner: 1 | 2 | null;
  player1Score: number;
  player2Score: number;
};

export type BallState = {
  id: number;
  x: number;
  y: number;
  pocketed: boolean;
  type: 'cue' | 'solid' | 'stripe' | 'eight' | 'snooker-red' | 'snooker-color';
  color: string;
  value?: number;
};

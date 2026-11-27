import { NextRequest, NextResponse } from 'next/server';
import { getRoom } from '@/lib/multiplayer';
import { isSupabaseConfigured } from '@/lib/supabase';

export async function GET(
    _request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    if (!isSupabaseConfigured) {
        return NextResponse.json(
            { error: 'Supabase is not configured' },
            { status: 503 }
        );
    }

    const { id } = await context.params;
    if (!id) {
        return NextResponse.json({ error: 'Missing room id' }, { status: 400 });
    }

    const room = await getRoom(id);
    if (!room) {
        return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    return NextResponse.json(room);
}

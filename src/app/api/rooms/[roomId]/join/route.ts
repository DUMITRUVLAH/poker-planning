import { NextRequest, NextResponse } from 'next/server'
import { createSupabase } from '@/lib/supabase'
import { customAlphabet } from 'nanoid'

const nanoid = customAlphabet('abcdefghijklmnopqrstuvwxyz0123456789', 8)

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params
  const { name, isSpectator = false } = await req.json()

  if (!name) return NextResponse.json({ error: 'name required' }, { status: 400 })

  const supabase = createSupabase()

  const { data: room } = await supabase
    .from('rooms')
    .select('id')
    .eq('id', roomId)
    .single()

  if (!room) return NextResponse.json({ error: 'Room not found' }, { status: 404 })

  const participantId = nanoid()

  const { error } = await supabase.from('participants').insert({
    id: participantId,
    room_id: roomId,
    name,
    is_spectator: isSpectator,
  })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ participantId })
}

import { NextRequest, NextResponse } from 'next/server'
import { createSupabase } from '@/lib/supabase'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params
  const { facilitatorId, storyIndex } = await req.json()

  const supabase = createSupabase()

  const { data: room } = await supabase
    .from('rooms')
    .select('facilitator_id')
    .eq('id', roomId)
    .single()

  if (!room) return NextResponse.json({ error: 'Room not found' }, { status: 404 })
  if (room.facilitator_id !== facilitatorId) {
    return NextResponse.json({ error: 'Only facilitator can reset' }, { status: 403 })
  }

  await supabase
    .from('votes')
    .delete()
    .eq('room_id', roomId)
    .eq('story_index', storyIndex ?? 0)

  await supabase
    .from('rooms')
    .update({ status: 'voting' })
    .eq('id', roomId)

  return NextResponse.json({ ok: true })
}

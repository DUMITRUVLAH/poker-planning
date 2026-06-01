import { NextRequest, NextResponse } from 'next/server'
import { createSupabase } from '@/lib/supabase'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params
  const { facilitatorId, story } = await req.json()

  const supabase = createSupabase()

  const { data: room } = await supabase
    .from('rooms')
    .select('facilitator_id')
    .eq('id', roomId)
    .single()

  if (!room) return NextResponse.json({ error: 'Room not found' }, { status: 404 })
  if (room.facilitator_id !== facilitatorId) {
    return NextResponse.json({ error: 'Only facilitator can set story' }, { status: 403 })
  }

  const { error } = await supabase
    .from('rooms')
    .update({ current_story: story, status: 'voting' })
    .eq('id', roomId)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ ok: true })
}

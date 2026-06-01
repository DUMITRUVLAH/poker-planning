import { NextRequest, NextResponse } from 'next/server'
import { createSupabase } from '@/lib/supabase'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params
  const { participantId, value, storyIndex = 0 } = await req.json()

  if (!participantId) return NextResponse.json({ error: 'participantId required' }, { status: 400 })

  const supabase = createSupabase()

  const { error } = await supabase
    .from('votes')
    .upsert({
      room_id: roomId,
      participant_id: participantId,
      story_index: storyIndex,
      value,
    }, { onConflict: 'room_id,participant_id,story_index' })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ ok: true })
}

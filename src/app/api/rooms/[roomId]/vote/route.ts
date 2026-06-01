import { NextRequest, NextResponse } from 'next/server'
import { createSupabase, DECKS } from '@/lib/supabase'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params
  const { participantId, value, storyIndex = 0 } = await req.json()

  if (!participantId) return NextResponse.json({ error: 'participantId required' }, { status: 400 })

  const supabase = createSupabase()

  // Verify room exists and is still in voting state
  const { data: room } = await supabase
    .from('rooms')
    .select('id, status, deck')
    .eq('id', roomId)
    .single()

  if (!room) return NextResponse.json({ error: 'Room not found' }, { status: 404 })
  if (room.status === 'revealed') return NextResponse.json({ error: 'Voting is closed' }, { status: 409 })

  // Verify participant belongs to this room
  const { data: participant } = await supabase
    .from('participants')
    .select('id, is_spectator')
    .eq('id', participantId)
    .eq('room_id', roomId)
    .single()

  if (!participant) return NextResponse.json({ error: 'Participant not in this room' }, { status: 403 })
  if (participant.is_spectator) return NextResponse.json({ error: 'Spectators cannot vote' }, { status: 403 })

  // Validate value is from the room's deck (or null for deselect)
  if (value !== null && value !== undefined) {
    const validValues = DECKS[room.deck] || DECKS.fibonacci
    if (!validValues.includes(value)) {
      return NextResponse.json({ error: 'Invalid vote value' }, { status: 400 })
    }
  }

  const { error } = await supabase
    .from('votes')
    .upsert({
      room_id: roomId,
      participant_id: participantId,
      story_index: storyIndex,
      value: value ?? null,
    }, { onConflict: 'room_id,participant_id,story_index' })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ ok: true })
}

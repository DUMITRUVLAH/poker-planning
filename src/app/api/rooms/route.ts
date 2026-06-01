import { NextRequest, NextResponse } from 'next/server'
import { createSupabase, DECKS } from '@/lib/supabase'
import { customAlphabet } from 'nanoid'

const nanoid = customAlphabet('abcdefghijklmnopqrstuvwxyz0123456789', 8)

export async function POST(req: NextRequest) {
  const { name, facilitatorName, deck = 'fibonacci' } = await req.json()

  if (!name?.trim() || !facilitatorName?.trim()) {
    return NextResponse.json({ error: 'name and facilitatorName required' }, { status: 400 })
  }

  if (!Object.keys(DECKS).includes(deck)) {
    return NextResponse.json({ error: 'Invalid deck' }, { status: 400 })
  }

  const supabase = createSupabase()
  const roomId = nanoid()
  const facilitatorId = nanoid()

  const { error: roomError } = await supabase.from('rooms').insert({
    id: roomId,
    name: name.trim(),
    facilitator_id: facilitatorId,
    deck,
    status: 'voting',
  })

  if (roomError) return NextResponse.json({ error: roomError.message }, { status: 500 })

  const { error: participantError } = await supabase.from('participants').insert({
    id: facilitatorId,
    room_id: roomId,
    name: facilitatorName.trim(),
    is_spectator: false,
  })

  if (participantError) return NextResponse.json({ error: participantError.message }, { status: 500 })

  return NextResponse.json({ roomId, participantId: facilitatorId })
}

import { NextRequest, NextResponse } from 'next/server'
import { createSupabase } from '@/lib/supabase'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params
  const { participantId } = await req.json()

  if (!participantId) return NextResponse.json({ valid: false })

  const supabase = createSupabase()

  const { data } = await supabase
    .from('participants')
    .select('id, name, is_spectator')
    .eq('id', participantId)
    .eq('room_id', roomId)
    .single()

  if (!data) return NextResponse.json({ valid: false })

  // Refresh last_seen on rejoin
  await supabase
    .from('participants')
    .update({ last_seen: new Date().toISOString() })
    .eq('id', participantId)

  return NextResponse.json({ valid: true, participant: data })
}

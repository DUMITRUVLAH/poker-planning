import { NextRequest, NextResponse } from 'next/server'
import { createSupabase } from '@/lib/supabase'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params
  const supabase = createSupabase()

  const [roomRes, participantsRes, votesRes, storiesRes] = await Promise.all([
    supabase.from('rooms').select('*').eq('id', roomId).single(),
    supabase.from('participants').select('*').eq('room_id', roomId),
    supabase.from('votes').select('*').eq('room_id', roomId),
    supabase.from('stories').select('*').eq('room_id', roomId).order('index'),
  ])

  if (!roomRes.data) return NextResponse.json({ error: 'Room not found' }, { status: 404 })

  const room = roomRes.data
  const participants = participantsRes.data || []
  const votes = votesRes.data || []
  const stories = storiesRes.data || []

  const rows: string[] = [
    `"Room","${room.name}"`,
    `"Room ID","${roomId}"`,
    `"Deck","${room.deck}"`,
    `"Exported","${new Date().toISOString()}"`,
    `""`,
    `"Story","Participant","Vote","Story Index"`,
  ]

  for (const vote of votes) {
    const participant = participants.find((p) => p.id === vote.participant_id)
    const story = stories.find((s) => s.index === vote.story_index)
    const storyTitle = story?.title || (vote.story_index === 0 && room.current_story) || `Story ${vote.story_index + 1}`
    rows.push(`"${storyTitle}","${participant?.name || 'Unknown'}","${vote.value || ''}","${vote.story_index}"`)
  }

  const csv = rows.join('\n')
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="poker-planning-${roomId}.csv"`,
    },
  })
}

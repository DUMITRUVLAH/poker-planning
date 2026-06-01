import { createClient } from '@supabase/supabase-js'

export function createSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

export type Room = {
  id: string
  name: string
  facilitator_id: string
  deck: string
  status: 'voting' | 'revealed'
  current_story: string | null
  created_at: string
}

export type Participant = {
  id: string
  room_id: string
  name: string
  is_spectator: boolean
  last_seen: string
  created_at: string
}

export type Vote = {
  id: string
  room_id: string
  participant_id: string
  story_index: number
  value: string | null
  created_at: string
}

export type Story = {
  id: string
  room_id: string
  title: string
  index: number
  final_estimate: string | null
  created_at: string
}

export const DECKS: Record<string, string[]> = {
  fibonacci: ['0', '1', '2', '3', '5', '8', '13', '20', '40', '100', '?', '∞'],
  tshirt: ['XS', 'S', 'M', 'L', 'XL', 'XXL', '?'],
  powers: ['1', '2', '4', '8', '16', '32', '64', '?'],
  simple: ['1', '2', '3', '5', '8', '13', '?'],
}

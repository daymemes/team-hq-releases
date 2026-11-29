export type Role = 'captain' | 'player' | 'substitute' | 'coach'
export type Availability = 'available' | 'unavailable' | 'limited'

export interface Profile {
  id: string
  username: string
  rl_username: string | null
  current_rank: string | null
  peak_rank: string | null
  avatar_url: string | null
  bio?: string
}
export interface Team { id: string; name: string }
export interface Member {
  team_id: string
  user_id: string
  role: Role
  availability: Availability
  is_starter: boolean
  lineup_position?: number | null
  joined_at: string
  profile: Profile | null
}
export interface Invite {
  id: string; code: string; role: Role; expires_at: string
  max_uses: number | null; uses: number; revoked: boolean; created_at: string
}

export const ROLE_LABEL: Record<Role, string> = { captain: 'Captain', player: 'Player', substitute: 'Substitute', coach: 'Manager' }
export const AVAIL_LABEL: Record<Availability, string> = { available: 'Available', unavailable: 'Unavailable', limited: 'Limited' }

const tiers = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Champion', 'Grand Champion']
export const RANKS = ['Unranked', ...tiers.flatMap(t => ['I', 'II', 'III'].map(d => `${t} ${d}`)), 'Supersonic Legend']

export type Requirement = { type: string; value: string | string[]; importance: string; level?: string; candidate_level?: string | null; status?: string; points?: number; possible_points?: number }
export type Match = { score: number | null; earned: number; possible: number; incomplete: boolean; required: number; required_matched: number; requirements: Requirement[] }
export type Person = { id: string; name: string; role: string; headline: string; city: string; open_to_work: boolean; photo?: string }
export type Resume = { id: string; title: string; skills: string[]; preferences: Record<string, string>; primary: boolean; visible: boolean }
export type Profile = Person & { about: string; skills: string[]; skill_levels: Record<string, string>; education: Record<string, string | number>[]; experience: Record<string, string>[]; projects: Record<string, string>[]; languages: Record<string, string>; certificates: Record<string, string>[]; preferences: Record<string, string>; links: Record<string, string>; years: number | null; resumes: Resume[] }
export type Job = { likes: number; views: number; id: string; title: string; field: string; city: string; format: string; employment: string; stipend: number | null; description: string; responsibilities: string; requirements: Requirement[]; questions: string[]; min_years: number | null; experience_text: string; entry: boolean; deadline: string | null; status: string; created_at: string; company_id: string; company_name: string; verified: boolean; match?: Match; band?: string; beginner: { status: string; reason: string; quote: string }; assistant_summary?: string; assistant_advice?: string }
export type Company = { premium: boolean; id: string; name: string; owner_id: string; industry: string; city: string; description: string; website: string; logo?: string; contact_email?: string; contact_phone?: string; verified: boolean; size: string }
export type Application = { id: string; person_id: string; person_name: string; person_city?: string; candidate_skills?: string[]; match_requirements?: { type: string; value: string | string[]; status: string; importance: string }[]; job_id: string; job_title: string; company_name: string; status: string; viewed: boolean; score: number | null; current_score: number | null; letter: string; resume_id?: string; answers?: Record<string, string>; notes: string; rating: number | null; created_at: string; history: { status: string; at: string; detail: Record<string, string> }[] }
export type Post = { id: string; author_id: string; author: string; author_photo?: string; headline: string; body: string; created_at: string; likes: number; reaction: string | null; comments: { id: string; author: string; author_photo?: string; body: string }[] }
export type Community = {
  groups: { id: string; name: string; description: string; members: number; joined: boolean; posts: { id: string; author: string; author_photo?: string; body: string }[] }[];
  events: { id: string; title: string; description: string; starts: string; location: string; attendees: number; joined: boolean }[];
  recommendations: { id: string; requester: string; writer: string; body: string; status: string; is_requester: boolean }[];
  reviews: { id: string; company: string; rating: number; pros: string; cons: string; response: string; status: string }[];
  proposals: { id: string; name: string; status: string }[];
  templates: { id: string; title: string; body: string }[];
  external: { id: string; title: string; company: string; source: string; status: string; notes: string }[];
  tags: string[]; companies_followed: string[]
}
export type State = {
  community: Community; premium_requests: { id: string; company_id: string; company: string; status: string }[];
  actor: Profile; people: Person[]; companies: Company[]; jobs: Job[];
  activity: Record<string, { liked: boolean; saved: boolean; hidden: boolean; views: number }>;
  applications: Application[]; posts: Post[]; connections: { id: string; sender_id: string; recipient_id: string; status: string }[];
  threads: { id: string; other_id: string; other: string; other_photo?: string; messages: { id: string; sender_id: string; body: string; at: string; read?: boolean }[] }[];
  notifications: { id: string; text: string; category: string; path: string; read: boolean; at: string }[];
  invitations: { id: string; person_id: string; job_id: string; job_title: string; status: string }[];
  following: string[]; skills: string[]; saved_searches: { id: string; name: string; filters: Record<string, string> }[];
  learning: { id: string; skill: string; status: string }[];
  analytics: { bands: Record<string, number>; skills: [string, number][]; applications: Record<string, number> }
}

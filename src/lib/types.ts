// Row shapes used by the UI. Regenerate full types with `npm run db:types`.
export type ProjectRole = 'viewer' | 'editor' | 'owner';
export type Visibility = 'private' | 'link' | 'public';

export interface Profile { id: string; username: string | null; display_name: string | null; bio: string | null; avatar_path: string | null; settings: { theme?: 'light' | 'dark' | 'system'; daily_goal_xp?: number } }
export interface Folder { id: string; owner_id: string; parent_id: string | null; name: string; position: number }
export interface Project { id: string; owner_id: string; name: string; description: string | null; visibility: Visibility; share_token: string; folder_id: string | null; created_at: string; updated_at: string }
export interface Member { project_id: string; user_id: string; role: ProjectRole; profiles?: Pick<Profile, 'display_name' | 'username' | 'avatar_path'> | null }
export interface Invitation { id: string; email: string | null; role: ProjectRole; token: string; expires_at: string; accepted_at: string | null }

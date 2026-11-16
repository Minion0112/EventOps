export type UserRole =
  | 'ORGANIZER'
  | 'DEPT_HEAD'
  | 'TEAM_LEAD'
  | 'VOLUNTEER';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phoneNumber?: string;
  role: UserRole;
  departmentId?: string;
  avatarUrl?: string;
}

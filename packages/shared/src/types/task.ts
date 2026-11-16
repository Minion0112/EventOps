export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'COMPLETED';

export interface TaskItem {
  id: string;
  eventId: string;
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  assignedToUserId?: string;
  departmentId?: string;
  dueTime?: string;
}

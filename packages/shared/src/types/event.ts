export type EventStatus = 'DRAFT' | 'UPCOMING' | 'LIVE' | 'COMPLETED' | 'ARCHIVED';

export interface EventOverview {
  id: string;
  name: string;
  code: string;
  organizationId: string;
  status: EventStatus;
  startDate: string;
  endDate: string;
  venueName: string;
}

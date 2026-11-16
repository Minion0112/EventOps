export type ModuleId =
  | 'overview'
  | 'walkie_talkie'
  | 'updates'
  | 'teams'
  | 'tasks'
  | 'schedule'
  | 'inventory'
  | 'help'
  | 'settings';

export interface ModuleDefinition {
  id: ModuleId;
  title: string;
  shortLabel: string;
  description: string;
  stageNumber: number;
  stageStatus: 'foundation' | 'planned' | 'deferred';
  routeMobile: string;
  routeWeb: string;
  badge?: string;
  isEmergency?: boolean;
}

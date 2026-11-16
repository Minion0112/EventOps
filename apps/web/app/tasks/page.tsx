import React from 'react';
import { PlaceholderView } from '../../components/PlaceholderView';

export default function TasksPage() {
  return (
    <PlaceholderView
      moduleName="Operational Task Dispatch"
      stageNumber={4}
      stageName="Task Management"
      description="Dynamic task creation, assignment to departments/members, deadline tracking, and blocker escalation during live event operations."
      plannedCapabilities={[
        'Task creation & rapid department assignment',
        'Urgency priorities (Low, Medium, High, Urgent)',
        'Status tracking (Todo, In Progress, Blocked, Done)',
        'Blocker reporting & immediate lead escalation',
        'Real-time task synchronization via Supabase',
        'Integration with inventory checkout requests',
      ]}
    />
  );
}

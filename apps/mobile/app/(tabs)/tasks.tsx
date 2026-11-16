import React from 'react';
import { OpsPlaceholder } from '../../components/OpsPlaceholder';

export default function TasksScreen() {
  return (
    <OpsPlaceholder
      title="Task Management"
      subtitle="Operational Dispatch & Progress Tracking"
      stageNumber={4}
      stageName="Task Management"
      capabilities={[
        'Task creation & instant field dispatch',
        'Deadlines & urgency priority levels',
        'Task description & checklist attachments',
        'Real-time status updates (Todo, In Progress, Done)',
        'One-tap blocker reporting & lead notification',
        'Completion tracking & verification logs',
      ]}
    />
  );
}

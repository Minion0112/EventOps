import React from 'react';
import { OpsPlaceholder } from '../../components/OpsPlaceholder';

export default function TeamsScreen() {
  return (
    <OpsPlaceholder
      title="Teams & Roles"
      subtitle="Operational Hierarchy & Rosters"
      stageNumber={3}
      stageName="Team and Role Management"
      capabilities={[
        'Department breakdown & sub-team structures',
        'Lead assignments & contact cards',
        'Volunteer member directory & active status',
        'Direct reporting relationships',
        'Role-based permissions & access keys',
        'Duty roster & shift schedules',
      ]}
    />
  );
}

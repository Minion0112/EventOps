import React from 'react';
import { PlaceholderView } from '../../components/PlaceholderView';

export default function TeamsPage() {
  return (
    <PlaceholderView
      moduleName="Team & Role Management"
      stageNumber={3}
      stageName="Team and Role Management"
      description="Configure organizational departments (Logistics, Security, Stage, Hospitality), assign team leads, and manage field volunteer rosters."
      plannedCapabilities={[
        'Department hierarchy & sub-teams',
        'Lead assignments & reporting relationships',
        'Member directory & direct contact cards',
        'Role-based permissions & channel access',
        'Duty roster management',
        'Field attendance tracking',
      ]}
    />
  );
}

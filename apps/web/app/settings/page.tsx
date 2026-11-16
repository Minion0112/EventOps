import React from 'react';
import { PlaceholderView } from '../../components/PlaceholderView';

export default function SettingsPage() {
  return (
    <PlaceholderView
      moduleName="System & Environment Settings"
      stageNumber={1}
      stageName="Authentication and Event Creation"
      description="Configure event identity, Supabase connection variables, LiveKit audio gateway tokens, and administrative roles."
      plannedCapabilities={[
        'Event branding & date configurations',
        'Supabase backend project connection settings',
        'LiveKit server credentials and channel quotas',
        'Role-based permission matrix configuration',
        'Audit logs and security events',
      ]}
    />
  );
}

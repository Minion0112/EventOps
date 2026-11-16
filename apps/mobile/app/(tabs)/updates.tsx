import React from 'react';
import { OpsPlaceholder } from '../../components/OpsPlaceholder';

export default function UpdatesScreen() {
  return (
    <OpsPlaceholder
      title="Live Event Updates"
      subtitle="Central Announcements & Dispatch Feed"
      stageNumber={5}
      stageName="Notifications and Live Updates"
      capabilities={[
        'General event operational announcements',
        'Department-specific dispatches & orders',
        'Emergency broadcast alerts with audio tone',
        'Read acknowledgments tracking',
        'Push notifications via Expo Notifications',
        'Time-stamped persistent message log',
      ]}
    />
  );
}

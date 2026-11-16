import React from 'react';
import { PlaceholderView } from '../../components/PlaceholderView';

export default function SchedulePage() {
  return (
    <PlaceholderView
      moduleName="Live Event Schedule & Venue Coordination"
      stageNumber={6}
      stageName="Live Event Schedule"
      description="Multi-venue, multi-stage scheduling matrix tracking real-time artist/speaker sessions, start/end delays, and venue coordinators."
      plannedCapabilities={[
        'Multi-stage timetable view (Main Stage, Hall A, VIP Lounge)',
        'Live session status (Upcoming, In Progress, Delayed, Done)',
        'Assigned stage coordinator tracking',
        'Instant schedule change notifications to team leads',
        'Time buffer & delay calculation',
        'Public vs operational timetable views',
      ]}
    />
  );
}

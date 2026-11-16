import React from 'react';
import { OpsPlaceholder } from '../../components/OpsPlaceholder';

export default function ScheduleScreen() {
  return (
    <OpsPlaceholder
      title="Event Schedule"
      subtitle="Timetable & Multi-Venue Tracking"
      stageNumber={6}
      stageName="Live Event Schedule"
      capabilities={[
        'Multiple venue & stage timetables',
        'Session breakdown with start/end times',
        'Assigned stage coordinator duty status',
        'Upcoming, In Progress, Completed, Delayed states',
        'Real-time schedule change push alerts',
        'Delay compensation & time-adjustment tracking',
      ]}
    />
  );
}

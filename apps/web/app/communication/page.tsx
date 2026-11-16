import React from 'react';
import { PlaceholderView } from '../../components/PlaceholderView';

export default function CommunicationPage() {
  return (
    <PlaceholderView
      moduleName="Voice Communication & Operational Feed"
      stageNumber={2}
      stageName="Digital Walkie-Talkie & Live Updates"
      description="Centralized command communication hub combining LiveKit/WebRTC push-to-talk voice channels with emergency broadcasts and department announcements."
      plannedCapabilities={[
        'Push-to-talk voice channels (Stage 2)',
        'Department-specific audio channels & priority override (Stage 2)',
        'Central announcement broadcast feed (Stage 5)',
        'Emergency priority broadcast alerts (Stage 5)',
        'Read acknowledgments & receipt auditing (Stage 5)',
        'WebRTC signaling via Supabase Realtime & LiveKit',
      ]}
    />
  );
}

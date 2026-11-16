import React from 'react';
import { OpsPlaceholder } from '../../components/OpsPlaceholder';

export default function WalkieTalkieScreen() {
  return (
    <OpsPlaceholder
      title="Digital Walkie-Talkie"
      subtitle="Push-to-Talk Voice Communications"
      stageNumber={2}
      stageName="Digital Walkie-Talkie"
      capabilities={[
        'Multiple frequency channels per event',
        'Department-specific channels (Security, Audio, Stage)',
        'Push-to-talk low-latency voice transmission',
        'Direct private voice communications',
        'Channel membership & priority audio override',
        'WebRTC/LiveKit connection & automatic reconnection',
      ]}
    />
  );
}

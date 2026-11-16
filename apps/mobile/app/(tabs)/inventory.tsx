import React from 'react';
import { OpsPlaceholder } from '../../components/OpsPlaceholder';

export default function InventoryScreen() {
  return (
    <OpsPlaceholder
      title="Inventory & Resources"
      subtitle="Equipment Allocation & Request Workflows"
      stageNumber={7}
      stageName="Inventory and Resource Management"
      capabilities={[
        'Equipment catalogue (radios, mics, cables, passes)',
        'Quantity & current availability counters',
        'Department allocation & assigned holder',
        'Resource request & lead approval workflows',
        'Issue and return scanning records',
        'Logistics task generation on approval',
      ]}
    />
  );
}

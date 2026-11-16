import React from 'react';
import { PlaceholderView } from '../../components/PlaceholderView';

export default function InventoryPage() {
  return (
    <PlaceholderView
      moduleName="Inventory & Resource Management"
      stageNumber={7}
      stageName="Inventory and Resource Management"
      description="Track critical event assets, radio equipment, microphones, badges, and coordinate approval workflows for department checkout and return."
      plannedCapabilities={[
        'Central hardware & resource catalogue',
        'Quantity and availability counters per location',
        'Department resource request & lead approval flow',
        'Issue and return scanning with responsible holder tracking',
        'Automated task generation for logistics delivery',
        'Loss & damage reporting',
      ]}
    />
  );
}

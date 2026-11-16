'use client';

import React from 'react';
import { ShieldAlert, Bell, Terminal } from 'lucide-react';

export function Header() {
  return (
    <header
      style={{
        height: '60px',
        backgroundColor: 'var(--bg-subtle)',
        borderBottom: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 24px',
        position: 'sticky',
        top: 0,
        zIndex: 10,
      }}
    >
      {/* Active Operational Context */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            padding: '4px 12px',
            borderRadius: 'var(--radius-md)',
          }}
        >
          <Terminal size={14} style={{ color: 'var(--accent-cyan)' }} />
          <span style={{ fontSize: '12px', fontFamily: 'monospace', color: 'var(--text-secondary)' }}>
            WORKSPACE: <strong style={{ color: 'var(--text-primary)' }}>GLOBAL DEMO EVENT</strong>
          </span>
        </div>
        <span className="badge badge-active">Live Operations Ready</span>
      </div>

      {/* Quick Action Indicators & User Session Badge */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '6px 12px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'rgba(244, 63, 94, 0.1)',
            border: '1px solid rgba(244, 63, 94, 0.3)',
            color: 'var(--accent-rose)',
            fontSize: '12px',
            fontWeight: 600,
          }}
        >
          <ShieldAlert size={14} />
          <span>Emergency Dispatch: Standby</span>
        </div>

        <div
          style={{
            width: '32px',
            height: '32px',
            borderRadius: 'var(--radius-full)',
            backgroundColor: 'var(--bg-elevated)',
            border: '1px solid var(--border-default)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-secondary)',
            fontSize: '12px',
            fontWeight: 700,
          }}
        >
          OP
        </div>
      </div>
    </header>
  );
}

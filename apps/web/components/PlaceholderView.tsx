import React from 'react';
import { AlertCircle, Clock, ShieldCheck } from 'lucide-react';

interface PlaceholderViewProps {
  moduleName: string;
  stageNumber: number;
  stageName: string;
  description: string;
  plannedCapabilities: string[];
}

export function PlaceholderView({
  moduleName,
  stageNumber,
  stageName,
  description,
  plannedCapabilities,
}: PlaceholderViewProps) {
  return (
    <div style={{ maxWidth: '900px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header Banner */}
      <div
        style={{
          borderLeft: '4px solid var(--accent-cyan)',
          paddingLeft: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
          <span className="badge badge-planned">Roadmap: Stage {stageNumber}</span>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
            {stageName}
          </span>
        </div>
        <h1 style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px' }}>
          {moduleName}
        </h1>
        <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: '22px' }}>
          {description}
        </p>
      </div>

      {/* Stage Notice Notice Box */}
      <div
        style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: '20px',
          display: 'flex',
          gap: '16px',
          alignItems: 'flex-start',
        }}
      >
        <AlertCircle size={20} style={{ color: 'var(--accent-amber)', flexShrink: 0, marginTop: '2px' }} />
        <div>
          <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>
            Architecture Foundation Stage (Stage 0)
          </div>
          <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '20px' }}>
            This navigation view is an architectural placeholder established in Stage 0. Per product governance rules,
            full module capabilities, database tables, and real-time synchronization will be unlocked in{' '}
            <strong style={{ color: 'var(--accent-cyan)' }}>Stage {stageNumber} ({stageName})</strong>.
          </div>
        </div>
      </div>

      {/* Planned Capabilities Checklist */}
      <div
        style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: '24px',
        }}
      >
        <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '16px' }}>
          Planned Module Capabilities (Stage {stageNumber})
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px' }}>
          {plannedCapabilities.map((cap, idx) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '10px 14px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
                fontSize: '13px',
                color: 'var(--text-secondary)',
              }}
            >
              <Clock size={14} style={{ color: 'var(--accent-cyan)', flexShrink: 0 }} />
              <span>{cap}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

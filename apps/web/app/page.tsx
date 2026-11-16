import React from 'react';
import Link from 'next/link';
import { MODULE_DEFINITIONS } from '@event-ops/shared';
import { Activity, Radio, Users, CheckSquare, Clock, Package, ShieldAlert, Layers } from 'lucide-react';

export default function OverviewPage() {
  const metricCards = [
    { label: 'Platform Stage', value: 'Stage 0', sub: 'Foundation Complete', color: 'var(--accent-cyan)' },
    { label: 'Target Clients', value: '2 Runtimes', sub: 'Mobile (Expo) & Web (Next)', color: 'var(--accent-emerald)' },
    { label: 'Architecture', value: 'Decoupled', sub: 'Shared Tokens & Domain Types', color: 'var(--accent-blue)' },
    { label: 'Backend Contract', value: 'Supabase', sub: 'Prepared for Stage 1', color: 'var(--accent-purple)' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '32px', maxWidth: '1200px' }}>
      {/* Title & Platform Summary */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
          <span className="badge badge-active">Active Operations System</span>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
            NODE V24 // NEXT.JS APP ROUTER
          </span>
        </div>
        <h1 style={{ fontSize: '28px', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
          Operations Command Console
        </h1>
        <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginTop: '4px', maxWidth: '720px' }}>
          Centralized command dashboard for live event coordination, dispatching, and field operations.
        </p>
      </div>

      {/* Metrics Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        {metricCards.map((m, idx) => (
          <div key={idx} className="ops-card">
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {m.label}
            </div>
            <div style={{ fontSize: '24px', fontWeight: 700, color: m.color, margin: '8px 0 4px', fontFamily: 'monospace' }}>
              {m.value}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              {m.sub}
            </div>
          </div>
        ))}
      </div>

      {/* Roadmap Modules Section */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)' }}>
              Operational Modules Roadmap
            </h2>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              High-level roadmap view of all platform modules and navigation targets.
            </p>
          </div>
          <span className="badge badge-neutral">Stage 0 Architecture</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '16px' }}>
          {MODULE_DEFINITIONS.filter(m => m.id !== 'overview').map((mod) => (
            <Link
              key={mod.id}
              href={mod.routeWeb}
              className="ops-card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '12px',
                cursor: 'pointer',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                  <span
                    className={
                      mod.isEmergency
                        ? 'badge badge-emergency'
                        : mod.stageStatus === 'foundation'
                        ? 'badge badge-active'
                        : 'badge badge-planned'
                    }
                  >
                    {mod.badge || 'Foundation'}
                  </span>
                  <span style={{ fontSize: '11px', color: 'var(--text-dim)', fontFamily: 'monospace' }}>
                    STAGE {mod.stageNumber}
                  </span>
                </div>
                <div style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                  {mod.title}
                </div>
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '19px' }}>
                  {mod.description}
                </div>
              </div>

              <div
                style={{
                  paddingTop: '10px',
                  borderTop: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '12px',
                  color: 'var(--accent-cyan)',
                }}
              >
                <span>Inspect View</span>
                <span>→</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

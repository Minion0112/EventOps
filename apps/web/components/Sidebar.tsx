'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  Calendar,
  Radio,
  Users,
  CheckSquare,
  Clock,
  Package,
  Settings,
  ShieldAlert,
} from 'lucide-react';

interface NavItem {
  name: string;
  href: string;
  icon: React.ElementType;
  badge?: string;
  isEmergency?: boolean;
}

const navItems: NavItem[] = [
  { name: 'Overview', href: '/', icon: Activity },
  { name: 'Events', href: '/events', icon: Calendar, badge: 'Stage 1' },
  { name: 'Teams', href: '/teams', icon: Users, badge: 'Stage 3' },
  { name: 'Communication', href: '/communication', icon: Radio, badge: 'Stage 2/5' },
  { name: 'Tasks', href: '/tasks', icon: CheckSquare, badge: 'Stage 4' },
  { name: 'Schedule', href: '/schedule', icon: Clock, badge: 'Stage 6' },
  { name: 'Inventory', href: '/inventory', icon: Package, badge: 'Stage 7' },
  { name: 'Settings', href: '/settings', icon: Settings, badge: 'Stage 1' },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside
      style={{
        width: '260px',
        backgroundColor: 'var(--bg-subtle)',
        borderRight: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        position: 'sticky',
        top: 0,
        zIndex: 20,
      }}
    >
      {/* Brand Header */}
      <div
        style={{
          padding: '20px',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
        }}
      >
        <div
          style={{
            width: '32px',
            height: '32px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-default)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--accent-cyan)',
          }}
        >
          <Activity size={18} />
        </div>
        <div>
          <div
            style={{
              fontSize: '14px',
              fontWeight: 700,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              color: 'var(--text-primary)',
            }}
          >
            OPS COMMAND
          </div>
          <div
            style={{
              fontSize: '11px',
              color: 'var(--text-muted)',
              fontFamily: 'monospace',
            }}
          >
            EVENT OPERATIONS
          </div>
        </div>
      </div>

      {/* Navigation Links */}
      <nav
        style={{
          flex: 1,
          padding: '16px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
          overflowY: 'auto',
        }}
      >
        <div
          style={{
            fontSize: '10px',
            fontWeight: 700,
            color: 'var(--text-dim)',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            padding: '8px 10px 4px',
          }}
        >
          Modules
        </div>

        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '9px 12px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: isActive ? 'var(--bg-elevated)' : 'transparent',
                color: isActive ? 'var(--accent-cyan)' : 'var(--text-secondary)',
                border: isActive
                  ? '1px solid var(--border-default)'
                  : '1px solid transparent',
                fontSize: '13px',
                fontWeight: isActive ? 600 : 500,
                transition: 'all 0.15s ease',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Icon
                  size={16}
                  style={{
                    color: isActive ? 'var(--accent-cyan)' : 'var(--text-muted)',
                  }}
                />
                <span>{item.name}</span>
              </div>
              {item.badge && (
                <span
                  style={{
                    fontSize: '10px',
                    fontFamily: 'monospace',
                    padding: '1px 6px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: isActive
                      ? 'rgba(0, 229, 255, 0.12)'
                      : 'rgba(100, 116, 139, 0.15)',
                    color: isActive ? 'var(--accent-cyan)' : 'var(--text-dim)',
                  }}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer System Status */}
      <div
        style={{
          padding: '16px 20px',
          borderTop: '1px solid var(--border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          backgroundColor: 'rgba(0,0,0,0.2)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Status</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <div className="pulse-dot" />
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                color: 'var(--accent-cyan)',
                fontFamily: 'monospace',
              }}
            >
              STAGE 0 FOUNDATION
            </span>
          </div>
        </div>
        <div style={{ fontSize: '11px', color: 'var(--text-dim)', fontFamily: 'monospace' }}>
          Platform Build v0.1.0
        </div>
      </div>
    </aside>
  );
}

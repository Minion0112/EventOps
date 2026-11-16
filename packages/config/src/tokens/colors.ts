export const colors = {
  // Deep charcoal and near-black surfaces
  surface: {
    bg: '#07080a',          // Base viewport background
    subtle: '#0f1115',      // Secondary surface / sidebar / tab bar
    card: '#151820',        // Panel & card surface
    overlay: '#1c212c',     // Dropdowns, modals, dialogs
    elevated: '#242a38',    // Active / elevated items
    highlight: '#2f374a',   // Hover state
  },

  // Structural borders
  border: {
    subtle: '#1f2430',
    default: '#2c3345',
    strong: '#3f4963',
    focus: '#00e5ff',
    emergency: '#f43f5e',
  },

  // High contrast typography
  text: {
    primary: '#f8fafc',     // Headers, main operational metrics
    secondary: '#94a3b8',   // Subheaders, descriptions
    muted: '#64748b',       // Timestamps, helper notes
    dim: '#475569',         // Inactive indicators
    inverse: '#07080a',     // Text on bright accents
  },

  // Operational accents (restrained & high-visibility)
  accent: {
    cyan: '#00e5ff',        // Primary operational focus / telemetry
    blue: '#3b82f6',        // Navigation / info
    emerald: '#10b981',     // Success / online / active
    amber: '#f59e0b',       // Warning / pending / delayed
    rose: '#f43f5e',        // Emergency / critical blocker
    purple: '#a855f7',      // Special channels / VIP
  },

  // Operational state semantics
  status: {
    active: '#10b981',
    pending: '#f59e0b',
    delayed: '#fb923c',
    critical: '#f43f5e',
    offline: '#64748b',
    info: '#38bdf8',
  },

  // Walkie-Talkie push-to-talk states
  ptt: {
    idle: '#1e2433',
    listen: '#065f46',      // Receiving transmission (dark emerald)
    transmit: '#991b1b',    // Transmitting voice (deep alert red)
    activeRing: '#f43f5e',
  },
} as const;

export type Colors = typeof colors;

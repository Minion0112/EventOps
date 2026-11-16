import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { colors, spacing, typography, radius } from '@event-ops/config';
import { ScreenHeader } from './ScreenHeader';

interface OpsPlaceholderProps {
  title: string;
  subtitle: string;
  stageNumber: number;
  stageName: string;
  isEmergency?: boolean;
  capabilities: string[];
}

export function OpsPlaceholder({
  title,
  subtitle,
  stageNumber,
  stageName,
  isEmergency,
  capabilities,
}: OpsPlaceholderProps) {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <ScreenHeader
        title={title}
        subtitle={subtitle}
        badge={`Stage ${stageNumber}`}
        isEmergency={isEmergency}
      />

      <View style={styles.body}>
        {/* Foundation Notice Card */}
        <View style={[styles.card, styles.alertCard, isEmergency && styles.emergencyAlertCard]}>
          <View style={styles.cardHeader}>
            <Text style={[styles.alertTitle, isEmergency && styles.emergencyAlertTitle]}>
              Stage 0 Foundation Placeholder
            </Text>
          </View>
          <Text style={styles.alertText}>
            This screen establishes mobile navigation and visual architecture. Live capabilities and database services
            will be activated in{' '}
            <Text style={{ color: isEmergency ? colors.accent.rose : colors.accent.cyan, fontWeight: '700' }}>
              Stage {stageNumber}: {stageName}
            </Text>
            .
          </Text>
        </View>

        {/* Planned Capabilities */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Planned Capabilities</Text>
          <View style={styles.list}>
            {capabilities.map((item, idx) => (
              <View key={idx} style={styles.listItem}>
                <View style={[styles.listBullet, isEmergency && styles.emergencyBullet]} />
                <Text style={styles.listText}>{item}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Technical Target */}
        <View style={[styles.card, styles.telemetryCard]}>
          <Text style={styles.telemetryTag}>FIELD SYSTEM SPEC</Text>
          <Text style={styles.telemetryText}>
            Architecture: Offline-resilient sync via Supabase Realtime & WebRTC voice channels.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface.bg,
  },
  content: {
    paddingBottom: spacing[10],
  },
  body: {
    padding: spacing[4],
    gap: spacing[4],
  },
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    padding: spacing[4],
  },
  alertCard: {
    backgroundColor: 'rgba(21, 24, 32, 0.95)',
    borderColor: colors.border.default,
  },
  emergencyAlertCard: {
    borderColor: 'rgba(244, 63, 94, 0.4)',
    backgroundColor: 'rgba(244, 63, 94, 0.08)',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing[2],
  },
  alertTitle: {
    fontSize: typography.fontSize.sm,
    fontWeight: '700',
    color: colors.accent.cyan,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  emergencyAlertTitle: {
    color: colors.accent.rose,
  },
  alertText: {
    fontSize: typography.fontSize.sm,
    color: colors.text.secondary,
    lineHeight: typography.lineHeight.sm,
  },
  sectionTitle: {
    fontSize: typography.fontSize.base,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: spacing[3],
  },
  list: {
    gap: spacing[2],
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingVertical: spacing[1],
  },
  listBullet: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.accent.cyan,
  },
  emergencyBullet: {
    backgroundColor: colors.accent.rose,
  },
  listText: {
    fontSize: typography.fontSize.sm,
    color: colors.text.secondary,
    flex: 1,
  },
  telemetryCard: {
    backgroundColor: 'rgba(7, 8, 10, 0.6)',
    borderColor: colors.border.subtle,
  },
  telemetryTag: {
    fontSize: 10,
    fontFamily: typography.fontFamily.mono,
    color: colors.text.muted,
    marginBottom: 4,
  },
  telemetryText: {
    fontSize: typography.fontSize.xs,
    color: colors.text.dim,
    lineHeight: 16,
  },
});

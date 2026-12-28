import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, typography } from '@event-ops/config';
import { useVoiceSession } from '../../lib/livekit';

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { connectionState } = useVoiceSession();
  const inVoiceChannel =
    connectionState === 'connected' || connectionState === 'reconnecting';

  return (
    <Tabs
      // Keep every tab screen clear of the status bar.
      sceneContainerStyle={{ paddingTop: insets.top, backgroundColor: colors.surface.subtle }}
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.surface.subtle,
          borderTopColor: colors.border.subtle,
          borderTopWidth: 1,
          height: 60,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarActiveTintColor: colors.accent.cyan,
        tabBarInactiveTintColor: colors.text.muted,
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '600',
          letterSpacing: 0.2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Overview',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="grid-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="walkie-talkie"
        options={{
          title: 'Walkie',
          // Voice keeps running on other tabs, so show that it is live.
          tabBarBadge: inVoiceChannel ? 'ON' : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.accent.emerald, fontSize: 9 },
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="radio-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="tasks"
        options={{
          title: 'Tasks',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="checkbox-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="schedule"
        options={{
          title: 'Schedule',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="calendar-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="help"
        options={{
          title: 'Emergency',
          tabBarActiveTintColor: colors.accent.rose,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="alert-circle-outline" size={size} color={color} />
          ),
        }}
      />

      {/* Additional product module routes accessible via Overview command deck */}
      <Tabs.Screen
        name="updates"
        options={{
          href: null,
          title: 'Updates',
        }}
      />
      <Tabs.Screen
        name="teams"
        options={{
          href: null,
          title: 'Teams',
        }}
      />
      <Tabs.Screen
        name="inventory"
        options={{
          href: null,
          title: 'Inventory',
        }}
      />
      <Tabs.Screen
        name="voice-session"
        options={{
          href: null,
          title: 'Voice Session',
        }}
      />
    </Tabs>
  );
}

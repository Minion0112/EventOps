import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography } from '@event-ops/config';

export default function TabsLayout() {
  return (
    <Tabs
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
      <Tabs.Screen
        name="create-event"
        options={{
          href: null,
          title: 'Create Event',
        }}
      />
      <Tabs.Screen
        name="edit-event"
        options={{
          href: null,
          title: 'Edit Event',
        }}
      />
      <Tabs.Screen
        name="event-details"
        options={{
          href: null,
          title: 'Event Details',
        }}
      />
    </Tabs>
  );
}

import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography } from "@event-ops/config";

import {
  formatDay,
  formatMonth,
  formatTime,
  getMonthCells,
  NO_DATE_TIME,
  splitTime,
  toDay,
  toTime,
  type DateTimeParts,
} from "../lib/eventDate";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

interface DateTimeFieldProps {
  /** Starts both labels, such as "Start" for "Start date" and "Start time". */
  name: string;
  value: DateTimeParts;
  onChange: (value: DateTimeParts) => void;
  /** Days before this one cannot be picked. */
  minDay?: string;
}

/** Separate date and time buttons, each opening its own picker. */
export function DateTimeField({
  name,
  value,
  onChange,
  minDay,
}: DateTimeFieldProps) {
  const [open, setOpen] = useState<"date" | "time" | null>(null);
  const close = () => setOpen(null);

  return (
    <View>
      <View style={styles.row}>
        <PickerButton
          label={`${name} date`}
          icon="calendar-outline"
          text={value.day && formatDay(value.day)}
          placeholder="Choose date"
          onPress={() => setOpen("date")}
        />
        <PickerButton
          label={`${name} time`}
          icon="time-outline"
          text={value.time && formatTime(value.time)}
          placeholder="Choose time"
          onPress={() => setOpen("time")}
        />
      </View>

      {(value.day !== "" || value.time !== "") && (
        <TouchableOpacity
          style={styles.clear}
          onPress={() => onChange(NO_DATE_TIME)}>
          <Text style={styles.link}>Clear {name.toLowerCase()}</Text>
        </TouchableOpacity>
      )}

      <Modal
        visible={open !== null}
        transparent
        animationType="fade"
        onRequestClose={close}>
        <Pressable style={styles.backdrop} onPress={close}>
          {/* Taps inside the sheet must not reach the backdrop and close it. */}
          <Pressable style={styles.sheet}>
            {open === "date" && (
              <Calendar
                value={value.day}
                minDay={minDay}
                onSelect={(day) => {
                  onChange({ ...value, day });
                  close();
                }}
              />
            )}
            {open === "time" && (
              <Clock
                title={`${name} time`}
                value={value.time}
                onSelect={(time) => {
                  onChange({ ...value, time });
                  close();
                }}
              />
            )}
            <TouchableOpacity style={styles.cancel} onPress={close}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function PickerButton({
  label,
  icon,
  text,
  placeholder,
  onPress,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
  placeholder: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.half}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity
        style={styles.button}
        onPress={onPress}
        accessibilityLabel={`${label}: ${text || "not set"}`}>
        <Ionicons name={icon} size={18} color={colors.accent.cyan} />
        <Text
          style={[styles.buttonText, !text && styles.placeholder]}
          numberOfLines={1}>
          {text || placeholder}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

function Calendar({
  value,
  minDay = "",
  onSelect,
}: {
  value: string;
  minDay?: string;
  onSelect: (day: string) => void;
}) {
  const today = toDay(new Date());
  const [year, month] = (value || minDay || today).split("-").map(Number);
  // First day of the month on screen.
  const [shown, setShown] = useState(new Date(year, month - 1, 1));

  const move = (months: number) =>
    setShown(new Date(shown.getFullYear(), shown.getMonth() + months, 1));

  return (
    <>
      <View style={styles.monthRow}>
        <TouchableOpacity
          style={styles.arrow}
          onPress={() => move(-1)}
          accessibilityLabel="Previous month">
          <Ionicons name="chevron-back" size={22} color={colors.accent.cyan} />
        </TouchableOpacity>
        <Text style={styles.heading}>{formatMonth(shown)}</Text>
        <TouchableOpacity
          style={styles.arrow}
          onPress={() => move(1)}
          accessibilityLabel="Next month">
          <Ionicons
            name="chevron-forward"
            size={22}
            color={colors.accent.cyan}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.grid}>
        {WEEKDAYS.map((weekday, index) => (
          <Text key={index} style={[styles.cell, styles.weekday]}>
            {weekday}
          </Text>
        ))}
        {getMonthCells(shown).map((day, index) => {
          if (!day) return <View key={index} style={styles.cell} />;

          // YYYY-MM-DD text sorts in date order.
          const disabled = day < minDay;
          const selected = day === value;

          return (
            <TouchableOpacity
              key={index}
              style={[
                styles.cell,
                day === today && styles.today,
                selected && styles.selected,
              ]}
              disabled={disabled}
              onPress={() => onSelect(day)}
              accessibilityLabel={formatDay(day)}>
              <Text
                style={[
                  styles.cellText,
                  disabled && styles.disabled,
                  selected && styles.selectedText,
                ]}>
                {Number(day.slice(8))}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </>
  );
}

function Clock({
  title,
  value,
  onSelect,
}: {
  title: string;
  value: string;
  onSelect: (time: string) => void;
}) {
  const initial = splitTime(value || "09:00");
  const [hour, setHour] = useState(initial.hour);
  const [minute, setMinute] = useState(initial.minute);
  const [isPm, setIsPm] = useState(initial.isPm);

  // Keep an existing time such as 9:07 available.
  const minutes = MINUTES.includes(initial.minute)
    ? MINUTES
    : [...MINUTES, initial.minute].sort((a, b) => a - b);

  const renderOptions = (
    options: number[],
    current: number,
    onPick: (option: number) => void,
    format: (option: number) => string,
  ) => (
    <View style={styles.options}>
      {options.map((option) => (
        <TouchableOpacity
          key={option}
          style={[styles.option, option === current && styles.selected]}
          onPress={() => onPick(option)}>
          <Text
            style={[
              styles.cellText,
              option === current && styles.selectedText,
            ]}>
            {format(option)}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  const time = toTime(hour, minute, isPm);

  return (
    <>
      <ScrollView>
        <Text style={styles.heading}>{title}</Text>
        <Text style={styles.preview}>{formatTime(time)}</Text>

        <Text style={styles.label}>Hour</Text>
        {renderOptions(HOURS, hour, setHour, String)}
        <Text style={styles.label}>Minute</Text>
        {renderOptions(minutes, minute, setMinute, (option) =>
          `:${String(option).padStart(2, "0")}`,
        )}

        <View style={styles.row}>
          {[false, true].map((pm) => (
            <TouchableOpacity
              key={String(pm)}
              style={[styles.period, pm === isPm && styles.selected]}
              onPress={() => setIsPm(pm)}>
              <Text
                style={[styles.cellText, pm === isPm && styles.selectedText]}>
                {pm ? "PM" : "AM"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <TouchableOpacity style={styles.done} onPress={() => onSelect(time)}>
        <Text style={styles.doneText}>Set time</Text>
      </TouchableOpacity>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing[3] },
  half: { flex: 1 },
  label: {
    marginTop: spacing[4],
    marginBottom: spacing[2],
    color: colors.text.secondary,
    fontSize: typography.fontSize.xs,
    fontWeight: "700",
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
    paddingHorizontal: spacing[3],
    paddingVertical: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.surface.card,
  },
  buttonText: {
    flex: 1,
    color: colors.text.primary,
    fontSize: typography.fontSize.sm,
  },
  placeholder: { color: colors.text.muted },
  clear: { alignSelf: "flex-end", paddingVertical: spacing[2] },
  link: { color: colors.accent.cyan, fontSize: typography.fontSize.xs },
  backdrop: {
    flex: 1,
    justifyContent: "center",
    padding: spacing[4],
    backgroundColor: "rgba(0, 0, 0, 0.65)",
  },
  sheet: {
    maxHeight: "90%",
    padding: spacing[4],
    borderRadius: radius.xl,
    backgroundColor: colors.surface.subtle,
  },
  monthRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing[3],
  },
  arrow: { padding: spacing[2] },
  heading: {
    textAlign: "center",
    color: colors.text.primary,
    fontSize: typography.fontSize.lg,
    fontWeight: "700",
  },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  // Just under a seventh, so rounding never pushes the last day to a new row.
  cell: {
    width: "14.28%",
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
  },
  cellText: { color: colors.text.primary, fontWeight: "600" },
  weekday: {
    height: 28,
    textAlign: "center",
    color: colors.text.muted,
    fontSize: typography.fontSize.xs,
  },
  today: { borderWidth: 1, borderColor: colors.border.strong },
  disabled: { color: colors.text.dim, opacity: 0.5 },
  selected: { backgroundColor: colors.accent.cyan },
  selectedText: { color: colors.text.inverse, fontWeight: "800" },
  preview: {
    marginTop: spacing[2],
    textAlign: "center",
    color: colors.accent.cyan,
    fontSize: typography.fontSize["2xl"],
    fontWeight: "700",
  },
  options: { flexDirection: "row", flexWrap: "wrap" },
  option: {
    width: "16.66%",
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
  },
  period: {
    flex: 1,
    marginTop: spacing[4],
    padding: spacing[3],
    alignItems: "center",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  done: {
    marginTop: spacing[4],
    padding: spacing[3],
    alignItems: "center",
    borderRadius: radius.md,
    backgroundColor: colors.accent.cyan,
  },
  doneText: { color: colors.text.inverse, fontWeight: "800" },
  cancel: { marginTop: spacing[2], padding: spacing[3], alignItems: "center" },
  cancelText: { color: colors.text.secondary, fontWeight: "700" },
});

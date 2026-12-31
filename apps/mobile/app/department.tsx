import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { colors, spacing } from "@event-ops/config";

import { AssignmentScreen } from "../components/AssignmentScreen";
import type { RoleOption } from "../components/RoleSheet";
import type { DepartmentRole } from "../lib/assignment";
import { deleteDepartment } from "../lib/department";
import { showError } from "../lib/errors";

const ROLES: RoleOption<DepartmentRole>[] = [
  {
    role: "lead",
    label: "Lead",
    plural: "LEADS",
    color: colors.accent.cyan,
    desc: "In charge of this department.",
  },
  {
    role: "member",
    label: "Member",
    plural: "MEMBERS",
    color: colors.text.secondary,
    desc: "Works in this department.",
  },
];

export default function DepartmentScreen() {
  const router = useRouter();
  const { departmentId, name } = useLocalSearchParams<{
    departmentId: string;
    name: string;
  }>();
  const [deleting, setDeleting] = useState(false);

  const handleDelete = () => {
    Alert.alert(
      `Delete ${name}?`,
      "This also deletes its voice channel. The people in it stay in your organisation.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              setDeleting(true);
              await deleteDepartment(departmentId);
              router.back();
            } catch (err) {
              showError("Not deleted", err);
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  };

  return (
    <AssignmentScreen
      kind="department"
      id={departmentId}
      eyebrow="DEPARTMENT"
      title={name}
      roles={ROLES}
      removeLabel="Remove from department"
      emptyText="Nobody is in this department yet."
      footer={
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={handleDelete}
          disabled={deleting}>
          {deleting ? (
            <ActivityIndicator color={colors.accent.rose} />
          ) : (
            <Text style={styles.deleteText}>Delete department</Text>
          )}
        </TouchableOpacity>
      }
    />
  );
}

const styles = StyleSheet.create({
  deleteButton: {
    marginTop: spacing[6],
    padding: spacing[4],
    alignItems: "center",
  },
  deleteText: { color: colors.accent.rose, fontWeight: "700" },
});

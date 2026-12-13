import { useRouter } from "expo-router";
import {
  ArrowLeft,
  Bell,
  CalendarCheck,
  CalendarClock,
  FileCheck2,
  Pill,
  Receipt,
} from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors, Radii, Spacing } from "@/constants/theme";
import { apiFetch, type PatientNotificationItem } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

function metaForTemplate(type: PatientNotificationItem["templateType"]) {
  switch (type) {
    case "FOLLOW_UP":
      return {
        label: "Follow-Up Reminder",
        bg: Colors.accentContainer,
        fg: Colors.onAccentContainer,
        Icon: CalendarClock,
      };
    case "APPOINTMENT_REMINDER":
      return {
        label: "Appointment Reminder",
        bg: Colors.primaryContainer,
        fg: Colors.onPrimaryContainer,
        Icon: CalendarCheck,
      };
    case "LAB_READY":
      return {
        label: "Lab Report Ready",
        bg: Colors.successContainer,
        fg: Colors.onSuccessContainer,
        Icon: FileCheck2,
      };
    case "PRESCRIPTION_READY":
      return {
        label: "Prescription Ready",
        bg: Colors.surfaceSubtle,
        fg: Colors.primary,
        Icon: Pill,
      };
    case "BILL_RECEIPT":
      return {
        label: "Bill Receipt",
        bg: Colors.surfaceSubtle,
        fg: Colors.primary,
        Icon: Receipt,
      };
    default:
      return {
        label: "Clinic Update",
        bg: Colors.surfaceSubtle,
        fg: Colors.primary,
        Icon: Bell,
      };
  }
}

export default function NotificationsInboxScreen() {
  const router = useRouter();
  const { mode, token, t } = useAuth();
  const [items, setItems] = useState<PatientNotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (mode !== "patient" || !token) {
      setLoading(false);
      return;
    }
    apiFetch<{ notifications: PatientNotificationItem[] }>(
      "/api/mobile/patient/notifications",
      { token }
    )
      .then((res) => setItems(res.notifications))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [mode, token]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable style={styles.backBtn} onPress={() => router.back()}>
            <ArrowLeft size={18} color={Colors.onSurface} />
          </Pressable>
          <View>
            <Text style={styles.headerTitle}>{t.notifications}</Text>
            <Text style={styles.headerSub}>
              {items.length} clinic updates
            </Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {loading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginVertical: 24 }} />
        ) : null}

        {!loading && items.length === 0 ? (
          <View style={styles.emptyCard}>
            <Bell size={32} color={Colors.muted} />
            <Text style={styles.emptyTitle}>No notifications yet</Text>
            <Text style={styles.emptySub}>
              Follow-up reminders, lab report alerts, and appointment confirmations
              will appear here.
            </Text>
          </View>
        ) : null}

        {items.map((item) => {
          const meta = metaForTemplate(item.templateType);
          const IconComponent = meta.Icon;
          return (
            <Pressable
              key={item.id}
              style={styles.card}
              onPress={() => router.push("/(patient)/records")}
            >
              <View style={[styles.iconCircle, { backgroundColor: meta.bg }]}>
                <IconComponent size={18} color={meta.fg} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={styles.rowBetween}>
                  <View style={[styles.badge, { backgroundColor: meta.bg }]}>
                    <Text style={[styles.badgeText, { color: meta.fg }]}>
                      {meta.label}
                    </Text>
                  </View>
                  <Text style={styles.timeText}>
                    {new Date(item.sentAt).toLocaleDateString()}
                  </Text>
                </View>
                <Text style={styles.title}>{item.subject || meta.label}</Text>
                <Text style={styles.message}>{item.message}</Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.surface },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.outline,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.surfaceCard,
    borderWidth: 1,
    borderColor: Colors.outline,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 19, fontWeight: "700", color: Colors.onSurface },
  headerSub: { fontSize: 12, color: Colors.muted },
  content: { padding: Spacing.lg, gap: Spacing.sm, paddingBottom: 32 },
  card: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.outline,
    padding: 14,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radii.full },
  badgeText: { fontSize: 11, fontWeight: "700" },
  timeText: { fontSize: 11, color: Colors.muted },
  title: { fontSize: 14, fontWeight: "700", color: Colors.onSurface },
  message: { fontSize: 13, color: Colors.muted, lineHeight: 18 },
  emptyCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.outline,
    padding: Spacing.xl,
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: Colors.onSurface },
  emptySub: { fontSize: 13, color: Colors.muted, textAlign: "center" },
});

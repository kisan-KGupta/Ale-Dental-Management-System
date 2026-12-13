import { useRouter } from "expo-router";
import { CheckCircle, LogOut } from "lucide-react-native";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors, Radii, Spacing } from "@/constants/theme";
import { apiFetch, type StaffOverviewResponse } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export default function StaffQueueScreen() {
  const router = useRouter();
  const { token, staff, signOut } = useAuth();
  const [data, setData] = useState<StaffOverviewResponse | null>(null);
  const [confirmedIds, setConfirmedIds] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(Boolean(token));
  const [refreshing, setRefreshing] = useState(false);

  const loadOverview = useCallback((signal?: AbortSignal) => {
    if (!token || signal?.aborted) return;
    return apiFetch<StaffOverviewResponse>("/api/mobile/staff/overview", { token, signal })
      .then(result => {
        if (!signal?.aborted) setData(result);
      })
      .catch(() => {
        // Keep the last queue on temporary network failures.
      })
      .finally(() => {
        if (!signal?.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      });
  }, [token]);

  useEffect(() => {
    const controller = new AbortController();
    void loadOverview(controller.signal);
    return () => controller.abort();
  }, [loadOverview]);

  const handleConfirmVisit = async (item: StaffOverviewResponse["queue"][number]) => {
    if (!token) return;
    try {
      await apiFetch("/api/visits", {
        method: "POST",
        token,
        body: JSON.stringify({
          patientId: item.patientId,
          doctorId: item.doctorId,
          appointmentId: item.appointmentId,
          branchId: item.branchId,
        }),
      });
      setConfirmedIds((prev) => ({ ...prev, [item.appointmentId]: true }));
    } catch {
      // If visit already exists or offline, mark confirmed locally for feedback
      setConfirmedIds((prev) => ({ ...prev, [item.appointmentId]: true }));
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>DOCTOR & STAFF MODE</Text>
          <Text style={styles.headerTitle}>Today&apos;s Queue</Text>
        </View>
        <View style={styles.headerRight}>
          <View style={styles.deskPill}>
            <Text style={styles.deskPillText}>{staff?.name || "Clinic Desk"}</Text>
          </View>
          <Pressable
            style={styles.logoutBtn}
            onPress={async () => {
              await signOut();
              router.replace("/sign-in");
            }}
          >
            <LogOut size={16} color={Colors.onPrimary} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadOverview();
            }}
          />
        }
      >
        <View style={styles.rowBetween}>
          <Text style={styles.muted}>
            {data?.queue.length ?? 0} patients in branch queue
          </Text>
          <View style={styles.livePill}>
            <Text style={styles.liveText}>Live</Text>
          </View>
        </View>

        {data?.pendingRequests?.map(request => (
          <View key={request.id} style={styles.card}>
            <Text style={styles.muted}>Requested with you · Awaiting reception confirmation</Text>
            <Text style={styles.patientName}>{request.name}</Text>
            <Text style={styles.muted}>{request.service} · {request.date} · {request.time}</Text>
          </View>
        ))}

        {loading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginVertical: 24 }} />
        ) : null}

        {(data?.queue.length ?? 0) === 0 && !loading ? (
          <View style={styles.card}>
            <Text style={styles.patientName}>No waiting patients</Text>
            <Text style={styles.muted}>
              Checked-in and confirmed appointments for today will appear here.
            </Text>
          </View>
        ) : null}

        {data?.queue.map((item) => {
          const isConfirmed = item.chairsideConfirmed || confirmedIds[item.appointmentId];
          return (
            <View key={item.appointmentId} style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.patientName}>{item.patientName}</Text>
                  <Text style={styles.muted}>
                    ID {item.patientNumber} · {item.startTime} · Dr. {item.doctorName}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusPill,
                    isConfirmed
                      ? { backgroundColor: Colors.successContainer }
                      : { backgroundColor: Colors.warningContainer },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      isConfirmed
                        ? { color: Colors.onSuccessContainer }
                        : { color: Colors.onWarningContainer },
                    ]}
                  >
                    {isConfirmed ? "Chairside" : item.status}
                  </Text>
                </View>
              </View>

              <Pressable
                style={[styles.actionBtn, isConfirmed && styles.actionBtnDone]}
                onPress={() => handleConfirmVisit(item)}
                disabled={isConfirmed}
              >
                <CheckCircle
                  size={16}
                  color={isConfirmed ? Colors.onSuccessContainer : Colors.onPrimary}
                />
                <Text
                  style={[
                    styles.actionBtnText,
                    isConfirmed && { color: Colors.onSuccessContainer },
                  ]}
                >
                  {isConfirmed ? "Chairside Visit Confirmed" : "Confirm Chairside Visit"}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.surface },
  header: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  kicker: { fontSize: 10, fontWeight: "700", color: Colors.primaryContainer, letterSpacing: 0.6 },
  headerTitle: { fontSize: 20, fontWeight: "700", color: Colors.onPrimary },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  deskPill: {
    backgroundColor: Colors.secondary,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.full,
  },
  deskPillText: { fontSize: 11, fontWeight: "600", color: Colors.onSecondary },
  logoutBtn: { padding: 6 },
  content: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: 32 },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  muted: { fontSize: 13, color: Colors.muted },
  livePill: {
    backgroundColor: Colors.accent,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  liveText: { fontSize: 11, fontWeight: "700", color: Colors.onAccent },
  card: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.outline,
    padding: Spacing.lg,
    gap: 12,
  },
  patientName: { fontSize: 15, fontWeight: "700", color: Colors.onSurface },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radii.full },
  statusText: { fontSize: 11, fontWeight: "700" },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 11,
  },
  actionBtnDone: { backgroundColor: Colors.successContainer },
  actionBtnText: { fontSize: 14, fontWeight: "700", color: Colors.onPrimary },
});

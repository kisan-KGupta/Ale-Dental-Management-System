import { useRouter } from "expo-router";
import { Calendar, Download, FileText, ZoomIn } from "lucide-react-native";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors, Radii, Spacing } from "@/constants/theme";
import { apiFetch, getApiBaseUrl, type PatientRecordsResponse } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

type RecordTab = "followups" | "prescriptions" | "labs" | "bills";

export default function PatientRecordsScreen() {
  const router = useRouter();
  const { mode, token, patient, t } = useAuth();
  const [activeTab, setActiveTab] = useState<RecordTab>("followups");
  const [records, setRecords] = useState<PatientRecordsResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);

  const loadRecords = useCallback((signal?: AbortSignal) => {
    if (mode !== "patient" || !token) return;
    return apiFetch<PatientRecordsResponse>("/api/mobile/patient/records", { token, signal })
      .then(result => { if (!signal?.aborted) { setRecords(result); setError(""); } })
      .catch(err => {
        if (!signal?.aborted) setError(err instanceof Error ? err.message : "Unable to load records. Pull down to retry.");
      }).finally(() => {
        if (!signal?.aborted) { setLoading(false); setRefreshing(false); }
      });
  }, [mode, token]);

  useEffect(() => {
    const controller = new AbortController();
    void loadRecords(controller.signal);
    return () => controller.abort();
  }, [loadRecords]);

  if (mode !== "patient" || !patient) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.emptyWrap}>
          <FileText size={44} color={Colors.primary} />
          <Text style={styles.emptyTitle}>Sign in to view your Records</Text>
          <Text style={styles.emptyText}>
            Access your scheduled Follow-Ups, Prescriptions, Lab Reports, and Bills.
          </Text>
          <Pressable style={styles.primaryBtn} onPress={() => router.replace("/sign-in")}>
            <Text style={styles.primaryBtnText}>Sign In with Phone or Card ID</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const tabs: Array<{ key: RecordTab; label: string }> = [
    { key: "followups", label: t.followUps },
    { key: "prescriptions", label: t.prescriptions },
    { key: "labs", label: t.labReports },
    { key: "bills", label: t.bills },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Patient Records</Text>
          <Text style={styles.headerSub}>
            {patient.name} · ID {patient.patientNumber}
          </Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pillRow}
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                style={[styles.pill, active && styles.pillActive]}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadRecords();
            }}
          />
        }
      >
        {error ? <Text accessibilityRole="alert" style={styles.cardMuted}>{error}</Text> : null}
        {loading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginVertical: 24 }} />
        ) : null}

        {activeTab === "followups" ? (
          (records?.followUps.length ?? 0) === 0 ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>No follow-ups scheduled</Text>
              <Text style={styles.cardMuted}>
                Your doctor&apos;s scheduled follow-up reminders will appear here.
              </Text>
            </View>
          ) : (
            records?.followUps.map((f) => (
              <View key={f.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{f.reason}</Text>
                    <Text style={styles.cardMuted}>
                      Dr. {f.doctorName} · {f.branchName}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusPill,
                      f.status === "COMPLETED"
                        ? { backgroundColor: Colors.successContainer }
                        : { backgroundColor: Colors.warningContainer },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        f.status === "COMPLETED"
                          ? { color: Colors.onSuccessContainer }
                          : { color: Colors.onWarningContainer },
                      ]}
                    >
                      {f.status}
                    </Text>
                  </View>
                </View>
                <View style={styles.iconRow}>
                  <Calendar size={15} color={Colors.primary} />
                  <Text style={styles.dateText}>Due Date: {f.date}</Text>
                </View>
                {f.instructions ? (
                  <Text style={styles.cardMuted}>{f.instructions}</Text>
                ) : null}
              </View>
            ))
          )
        ) : null}

        {activeTab === "prescriptions" ? (
          (records?.prescriptions.length ?? 0) === 0 ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>No prescriptions yet</Text>
              <Text style={styles.cardMuted}>
                OPD prescription card photos and medicine notes appear here.
              </Text>
            </View>
          ) : (
            records?.prescriptions.map((p) => {
              const photoUri = p.cardPhotoUrl
                ? p.cardPhotoUrl.startsWith("http") || p.cardPhotoUrl.startsWith("data:")
                  ? p.cardPhotoUrl
                  : `${getApiBaseUrl()}${p.cardPhotoUrl}`
                : null;
              return (
                <View key={p.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>OPD Prescription</Text>
                      <Text style={styles.cardMuted}>
                        Dr. {p.doctorName} · {p.date}
                      </Text>
                    </View>
                    <View style={styles.subtlePill}>
                      <Text style={styles.subtlePillText}>{p.branchName}</Text>
                    </View>
                  </View>
                  {photoUri ? (
                    <>
                      <Image alt="Prescription card" source={{ uri: photoUri }} style={styles.cardImage} />
                      <Pressable
                        style={styles.secondaryBtn}
                        onPress={() => setPreviewPhoto(photoUri)}
                      >
                        <ZoomIn size={16} color={Colors.primary} />
                        <Text style={styles.secondaryBtnText}>View Full OPD Card</Text>
                      </Pressable>
                    </>
                  ) : null}
                  {p.medicines.map((m, idx) => (
                    <View key={m.id ?? idx} style={styles.medRow}>
                      <Text style={styles.medName}>{m.name}</Text>
                      <Text style={styles.cardMuted}>
                        {[m.dosage, m.frequency, m.duration].filter(Boolean).join(" · ")}
                      </Text>
                    </View>
                  ))}
                  {p.notes ? <Text style={styles.cardMuted}>{p.notes}</Text> : null}
                </View>
              );
            })
          )
        ) : null}

        {activeTab === "labs" ? (
          (records?.labReports.length ?? 0) === 0 ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>No laboratory reports yet</Text>
              <Text style={styles.cardMuted}>
                Released investigation reports will appear here automatically.
              </Text>
            </View>
          ) : (
            records?.labReports.map((lab) => (
              <View key={lab.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{lab.testSummary}</Text>
                    <Text style={styles.cardMuted}>
                      {lab.reference} · {lab.date} · {lab.branchName}
                    </Text>
                  </View>
                  <View style={styles.successPill}>
                    <Text style={styles.successText}>{lab.status}</Text>
                  </View>
                </View>
                {lab.items.slice(0, 4).map((item) => (
                  <View key={item.id} style={styles.rowBetween}>
                    <Text style={styles.cardMuted}>{item.testName}</Text>
                    <Text style={styles.dateText}>
                      {item.resultValue
                        ? `${item.resultValue} ${item.unit ?? ""}`.trim()
                        : "Pending"}
                    </Text>
                  </View>
                ))}
                {lab.status === "RELEASED" ? (
                  <View style={styles.primaryBtn}>
                    <Download size={16} color={Colors.onPrimary} />
                    <Text style={styles.primaryBtnText}>Report Released</Text>
                  </View>
                ) : null}
              </View>
            ))
          )
        ) : null}

        {activeTab === "bills" ? (
          (records?.bills.length ?? 0) === 0 ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>No invoices yet</Text>
              <Text style={styles.cardMuted}>
                Your clinic invoices and payment receipts will appear here.
              </Text>
            </View>
          ) : (
            records?.bills.map((bill) => (
              <View key={bill.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>Invoice #{bill.reference}</Text>
                    <Text style={styles.cardMuted}>
                      {bill.date} · {bill.summary}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusPill,
                      bill.dueNpr === 0
                        ? { backgroundColor: Colors.successContainer }
                        : { backgroundColor: Colors.warningContainer },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        bill.dueNpr === 0
                          ? { color: Colors.onSuccessContainer }
                          : { color: Colors.onWarningContainer },
                      ]}
                    >
                      {bill.status}
                    </Text>
                  </View>
                </View>
                <View style={styles.billGrid}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardMuted}>Total</Text>
                    <Text style={styles.billAmount}>Rs. {bill.totalNpr}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardMuted}>Paid</Text>
                    <Text style={[styles.billAmount, { color: Colors.success }]}>
                      Rs. {bill.paidNpr}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardMuted}>Due</Text>
                    <Text style={styles.billAmount}>Rs. {bill.dueNpr}</Text>
                  </View>
                </View>
              </View>
            ))
          )
        ) : null}
      </ScrollView>

      <Modal visible={Boolean(previewPhoto)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            {previewPhoto ? (
              <Image
                alt="Prescription card preview"
                source={{ uri: previewPhoto }}
                style={styles.modalImage}
                resizeMode="contain"
              />
            ) : null}
            <Pressable
              style={styles.primaryBtn}
              onPress={() => setPreviewPhoto(null)}
            >
              <Text style={styles.primaryBtnText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.surface },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.outline,
    gap: 12,
  },
  headerTitle: { fontSize: 20, fontWeight: "700", color: Colors.onSurface },
  headerSub: { fontSize: 12, color: Colors.muted, marginTop: 2 },
  pillRow: { gap: 8, paddingBottom: 4 },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.full,
    backgroundColor: Colors.surfaceCard,
    borderWidth: 1,
    borderColor: Colors.outline,
  },
  pillActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  pillText: { fontSize: 13, fontWeight: "600", color: Colors.muted },
  pillTextActive: { color: Colors.onPrimary },
  content: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: 32 },
  card: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.outline,
    padding: Spacing.lg,
    gap: 10,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  cardTitle: { fontSize: 15, fontWeight: "700", color: Colors.onSurface },
  cardMuted: { fontSize: 13, color: Colors.muted },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radii.full },
  statusText: { fontSize: 11, fontWeight: "700" },
  subtlePill: {
    backgroundColor: Colors.surfaceSubtle,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  subtlePillText: { fontSize: 11, fontWeight: "600", color: Colors.primary },
  successPill: {
    backgroundColor: Colors.successContainer,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  successText: { fontSize: 11, fontWeight: "700", color: Colors.onSuccessContainer },
  iconRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  dateText: { fontSize: 13, fontWeight: "600", color: Colors.onSurface },
  cardImage: {
    width: "100%",
    height: 160,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.outline,
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: Radii.md,
    paddingVertical: 11,
  },
  secondaryBtnText: { fontSize: 14, fontWeight: "600", color: Colors.primary },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  primaryBtnText: { fontSize: 14, fontWeight: "700", color: Colors.onPrimary },
  medRow: {
    borderTopWidth: 1,
    borderTopColor: Colors.outline,
    paddingTop: 8,
    gap: 2,
  },
  medName: { fontSize: 14, fontWeight: "600", color: Colors.onSurface },
  billGrid: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: Colors.outline,
    paddingTop: 10,
    gap: 8,
  },
  billAmount: { fontSize: 14, fontWeight: "700", color: Colors.onSurface, marginTop: 2 },
  emptyWrap: {
    flex: 1,
    padding: Spacing.xl,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: Colors.onSurface },
  emptyText: { fontSize: 14, color: Colors.muted, textAlign: "center" },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.75)",
    padding: Spacing.lg,
    justifyContent: "center",
  },
  modalBox: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    gap: 12,
  },
  modalImage: { width: "100%", height: 380 },
});

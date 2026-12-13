import { CheckCircle2, Send } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors, Radii, Spacing } from "@/constants/theme";
import { apiFetch, type StaffOverviewResponse } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const CHANNELS = ["SMS", "WHATSAPP", "EMAIL"] as const;
const TEMPLATES = [
  { key: "FOLLOW_UP", label: "Follow-Up" },
  { key: "LAB_READY", label: "Lab Ready" },
  { key: "APPOINTMENT_REMINDER", label: "Appointment Reminder" },
] as const;

export default function StaffFollowUpsScreen() {
  const { token } = useAuth();
  const [followUps, setFollowUps] = useState<StaffOverviewResponse["followUps"]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [channel, setChannel] = useState<(typeof CHANNELS)[number]>("SMS");
  const [template, setTemplate] =
    useState<(typeof TEMPLATES)[number]["key"]>("FOLLOW_UP");
  const [message, setMessage] = useState(
    "Namaste! This is a friendly follow-up reminder from Ale Dental Clinic."
  );
  const [busy, setBusy] = useState(false);
  const [sentNotice, setSentNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    apiFetch<StaffOverviewResponse>("/api/mobile/staff/overview", { token })
      .then((res) => setFollowUps(res.followUps))
      .catch(() => setSentNotice("Unable to load follow-ups. Reopen this screen to retry."));
  }, [token]);

  const target = followUps[selectedIndex];

  const handleSend = async () => {
    if (!token || !target) return;
    setBusy(true);
    setSentNotice(null);
    try {
      await apiFetch("/api/patient-notifications", {
        method: "POST",
        token,
        body: JSON.stringify({
          patientId: target.patientId,
          patientName: target.patientName,
          channel,
          recipient: target.patientPhone || "9800000000",
          templateType: template,
          subject:
            template === "FOLLOW_UP"
              ? "Dental Follow-Up Reminder"
              : template === "LAB_READY"
              ? "Lab Report Ready"
              : "Appointment Reminder",
          message: message.trim(),
          relatedType: "general",
          branchId: target.branchId,
        }),
      });
      setSentNotice(`Notification sent to ${target.patientName} via ${channel}.`);
    } catch (err) {
      setSentNotice(err instanceof Error ? err.message : "Failed to send notification.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.kicker}>DOCTOR & STAFF MODE</Text>
        <Text style={styles.headerTitle}>Follow-Ups & Notify</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {followUps.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.title}>No scheduled follow-ups</Text>
            <Text style={styles.muted}>
              Patients due for follow-up in your branch will appear here.
            </Text>
          </View>
        ) : (
          followUps.map((f, idx) => {
            const active = idx === selectedIndex;
            return (
              <Pressable
                key={f.id}
                onPress={() => setSelectedIndex(idx)}
                style={[styles.card, active && styles.cardActive]}
              >
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>
                      {f.patientName} ({f.patientNumber})
                    </Text>
                    <Text style={styles.muted}>
                      Due: {f.date} · {f.reason}
                    </Text>
                  </View>
                  <View style={styles.duePill}>
                    <Text style={styles.dueText}>{f.status}</Text>
                  </View>
                </View>
              </Pressable>
            );
          })
        )}

        {/* Quick Send Notification Sheet */}
        <View style={styles.card}>
          <Text style={styles.title}>Send Notification</Text>
          {target ? (
            <Text style={styles.muted}>
              To: {target.patientName} ({target.patientPhone || "No phone"})
            </Text>
          ) : null}

          <Text style={styles.label}>Channel</Text>
          <View style={styles.channelRow}>
            {CHANNELS.map((c) => {
              const active = c === channel;
              return (
                <Pressable
                  key={c}
                  onPress={() => setChannel(c)}
                  style={[styles.channelBtn, active && styles.channelBtnActive]}
                >
                  <Text
                    style={[
                      styles.channelText,
                      active && { color: Colors.onPrimary },
                    ]}
                  >
                    {c}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>Template</Text>
          <View style={styles.templateWrap}>
            {TEMPLATES.map((tpl) => {
              const active = tpl.key === template;
              return (
                <Pressable
                  key={tpl.key}
                  onPress={() => setTemplate(tpl.key)}
                  style={[styles.tplChip, active && styles.tplChipActive]}
                >
                  <Text
                    style={[styles.tplText, active && { color: Colors.primary }]}
                  >
                    {tpl.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <TextInput
            style={[styles.input, { minHeight: 74, textAlignVertical: "top" }]}
            value={message}
            onChangeText={setMessage}
            multiline
          />

          {sentNotice ? (
            <View style={styles.sentBanner}>
              <CheckCircle2 size={15} color={Colors.onSuccessContainer} />
              <Text style={styles.sentText}>{sentNotice}</Text>
            </View>
          ) : null}

          <Pressable
            style={[styles.sendBtn, (!target || busy) && { opacity: 0.6 }]}
            onPress={handleSend}
            disabled={!target || busy}
          >
            {busy ? (
              <ActivityIndicator color={Colors.onPrimary} />
            ) : (
              <>
                <Send size={16} color={Colors.onPrimary} />
                <Text style={styles.sendText}>Send Notification</Text>
              </>
            )}
          </Pressable>
        </View>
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
  },
  kicker: { fontSize: 10, fontWeight: "700", color: Colors.primaryContainer, letterSpacing: 0.6 },
  headerTitle: { fontSize: 20, fontWeight: "700", color: Colors.onPrimary },
  content: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: 32 },
  card: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.outline,
    padding: Spacing.lg,
    gap: 10,
  },
  cardActive: { borderWidth: 2, borderColor: Colors.primary },
  rowBetween: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  title: { fontSize: 15, fontWeight: "700", color: Colors.onSurface },
  muted: { fontSize: 13, color: Colors.muted },
  duePill: {
    backgroundColor: Colors.warningContainer,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  dueText: { fontSize: 11, fontWeight: "700", color: Colors.onWarningContainer },
  label: { fontSize: 12, fontWeight: "600", color: Colors.onSurface },
  channelRow: { flexDirection: "row", gap: 8 },
  channelBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.outline,
    alignItems: "center",
    backgroundColor: Colors.surface,
  },
  channelBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  channelText: { fontSize: 12, fontWeight: "700", color: Colors.onSurface },
  templateWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tplChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: Colors.outline,
    backgroundColor: Colors.surface,
  },
  tplChipActive: { borderColor: Colors.primary, backgroundColor: Colors.surfaceSubtle },
  tplText: { fontSize: 12, fontWeight: "600", color: Colors.muted },
  input: {
    borderWidth: 1,
    borderColor: Colors.outline,
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: Colors.onSurface,
  },
  sentBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.successContainer,
    padding: 10,
    borderRadius: Radii.sm,
  },
  sentText: { fontSize: 12, fontWeight: "600", color: Colors.onSuccessContainer },
  sendBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 13,
  },
  sendText: { fontSize: 14, fontWeight: "700", color: Colors.onPrimary },
});

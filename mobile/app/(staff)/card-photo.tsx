import * as ImagePicker from "expo-image-picker";
import { Camera, CheckCircle2, Send, Upload } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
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

export default function StaffCardPhotoScreen() {
  const { token } = useAuth();
  const [queue, setQueue] = useState<StaffOverviewResponse["queue"]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    apiFetch<StaffOverviewResponse>("/api/mobile/staff/overview", { token })
      .then((res) => setQueue(res.queue))
      .catch(() => setStatusMsg("Unable to load the patient queue. Reopen this screen to retry."));
  }, [token]);

  const currentPatient = queue[selectedIndex];

  const pickImage = async (useCamera: boolean) => {
    setStatusMsg(null);
    if (useCamera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        setStatusMsg("Camera permission is required to snap the OPD card.");
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        base64: true,
        quality: 0.7,
      });
      if (!result.canceled && result.assets[0]) {
        setPhotoUri(result.assets[0].uri);
        setPhotoBase64(
          result.assets[0].base64
            ? `data:image/jpeg;base64,${result.assets[0].base64}`
            : null
        );
      }
    } else {
      const result = await ImagePicker.launchImageLibraryAsync({
        base64: true,
        quality: 0.7,
      });
      if (!result.canceled && result.assets[0]) {
        setPhotoUri(result.assets[0].uri);
        setPhotoBase64(
          result.assets[0].base64
            ? `data:image/jpeg;base64,${result.assets[0].base64}`
            : null
        );
      }
    }
  };

  const handleSubmit = async () => {
    if (!token || !currentPatient || !photoBase64) {
      setStatusMsg("Select a patient and capture/choose an OPD card photo first.");
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    try {
      await apiFetch("/api/prescriptions/dispense", {
        method: "POST",
        token,
        body: JSON.stringify({
          patientId: currentPatient.patientId,
          visitId: currentPatient.visitId ?? undefined,
          appointmentId: currentPatient.appointmentId,
          branchId: currentPatient.branchId,
          cardPhotoDataUrl: photoBase64,
          cardPhotoCaption: caption.trim() || "OPD Prescription Card",
        }),
      });
      setStatusMsg("OPD card submitted & reception notified.");
      setPhotoUri(null);
      setPhotoBase64(null);
      setCaption("");
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.kicker}>DOCTOR & STAFF MODE</Text>
        <Text style={styles.headerTitle}>OPD Card Photo</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {queue.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {queue.map((item, idx) => {
              const active = idx === selectedIndex;
              return (
                <Pressable
                  key={item.appointmentId}
                  onPress={() => setSelectedIndex(idx)}
                  style={[styles.patientChip, active && styles.patientChipActive]}
                >
                  <Text style={[styles.chipText, active && { color: Colors.onPrimary }]}>
                    {item.patientName} ({item.patientNumber})
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.title}>
            {currentPatient
              ? `${currentPatient.patientName} (${currentPatient.patientNumber})`
              : "No active patient selected"}
          </Text>
          <Text style={styles.muted}>Snap handwritten OPD prescription card</Text>

          <View style={styles.previewBox}>
            {photoUri ? (
              <Image alt="Captured patient card" source={{ uri: photoUri }} style={styles.previewImage} resizeMode="cover" />
            ) : (
              <View style={styles.placeholderBox}>
                <Camera size={36} color={Colors.muted} />
                <Text style={styles.muted}>No photo captured yet</Text>
              </View>
            )}
          </View>

          <View style={styles.btnRow}>
            <Pressable style={styles.secondaryBtn} onPress={() => pickImage(true)}>
              <Camera size={16} color={Colors.primary} />
              <Text style={styles.secondaryBtnText}>Camera</Text>
            </Pressable>
            <Pressable style={styles.secondaryBtn} onPress={() => pickImage(false)}>
              <Upload size={16} color={Colors.primary} />
              <Text style={styles.secondaryBtnText}>Gallery</Text>
            </Pressable>
          </View>

          <TextInput
            style={styles.input}
            value={caption}
            onChangeText={setCaption}
            placeholder="Optional 1-line memo for reception..."
            placeholderTextColor={Colors.muted}
          />

          {statusMsg ? (
            <View style={styles.statusBanner}>
              <CheckCircle2 size={16} color={Colors.onSuccessContainer} />
              <Text style={styles.statusText}>{statusMsg}</Text>
            </View>
          ) : null}

          <Pressable
            style={[styles.submitBtn, busy && { opacity: 0.6 }]}
            onPress={handleSubmit}
            disabled={busy}
          >
            {busy ? (
              <ActivityIndicator color={Colors.onAccent} />
            ) : (
              <>
                <Send size={16} color={Colors.onAccent} />
                <Text style={styles.submitText}>Submit & Notify Reception</Text>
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
  patientChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: Colors.outline,
    backgroundColor: Colors.surfaceCard,
  },
  patientChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 12, fontWeight: "600", color: Colors.onSurface },
  card: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.outline,
    padding: Spacing.lg,
    gap: 12,
  },
  title: { fontSize: 16, fontWeight: "700", color: Colors.onSurface },
  muted: { fontSize: 13, color: Colors.muted },
  previewBox: {
    height: 220,
    borderRadius: Radii.lg,
    borderWidth: 2,
    borderColor: Colors.primary,
    overflow: "hidden",
    backgroundColor: Colors.surface,
  },
  previewImage: { width: "100%", height: "100%" },
  placeholderBox: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  btnRow: { flexDirection: "row", gap: 10 },
  secondaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: Radii.md,
    paddingVertical: 11,
  },
  secondaryBtnText: { fontSize: 13, fontWeight: "700", color: Colors.primary },
  input: {
    borderWidth: 1,
    borderColor: Colors.outline,
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: Colors.onSurface,
  },
  statusBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.successContainer,
    padding: 10,
    borderRadius: Radii.sm,
  },
  statusText: { fontSize: 12, fontWeight: "600", color: Colors.onSuccessContainer },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.accent,
    borderRadius: Radii.md,
    paddingVertical: 13,
  },
  submitText: { fontSize: 14, fontWeight: "700", color: Colors.onAccent },
});

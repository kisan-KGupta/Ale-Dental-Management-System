import { useRouter } from "expo-router";
import { ArrowLeft, CheckCircle, CheckCircle2 } from "lucide-react-native";
import { uuid } from "expo-modules-core";
import React, { useEffect, useState, useRef } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors, Radii, Spacing } from "@/constants/theme";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const TIME_SLOTS = ["Morning", "Afternoon", "Flexible"];

function todayIso(): string {
  const now = new Date(Date.now() + 345 * 60_000);
  return now.toISOString().slice(0, 10);
}

export default function BookAppointmentScreen() {
  const router = useRouter();
  const { patient } = useAuth();

  const [branches, setBranches] = useState<Array<{ id: string; name: string; subtitle: string }>>([]);
  const [services, setServices] = useState<Array<{ id: string; name: string }>>([]);
  const [doctors, setDoctors] = useState<Array<{ id: string; name: string; branchId: string }>>([]);
  const [doctor, setDoctor] = useState("");
  const [serviceFilter, setServiceFilter] = useState("");
  const retry = useRef({ body: "", key: "" });

  const [branchId, setBranchId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [preferredDate, setPreferredDate] = useState(todayIso());
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[1]);
  const [patientName, setPatientName] = useState(patient?.name ?? "");
  const [patientPhone, setPatientPhone] = useState(patient?.phone ?? "");
  const [note, setNote] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successRef, setSuccessRef] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{
      doctors: typeof doctors;
      branches?: Array<{ id: string; name: string; address?: string }>;
      services?: Array<{ id: string; name: string }>;
    }>("/api/public/appointment-requests")
      .then((res) => {
        setDoctors(res.doctors);
        if (res.branches && res.branches.length > 0) {
          setBranches(
            res.branches.map((b) => ({
              id: b.id,
              name: b.name,
              subtitle: b.address || "Ale Dental Clinic",
            }))
          );
          setBranchId(res.branches[0].id);
        }
        if (res.services && res.services.length > 0) {
          setServices(res.services);
          setServiceId("");
        }
      })
      .catch(() => {
        setError("Unable to load clinic options. Reopen booking to retry.");
      });
  }, []);

  const handleSubmit = async () => {
    setError(null);
    if (!patientName.trim() || !patientPhone.trim()) {
      setError("Please enter your name and mobile number.");
      return;
    }
    setBusy(true);
    try {
      if (!branchId || !serviceId) throw new Error("Select a branch and service.");
      const input = {
        branch: branchId, service: serviceId, doctor: doctor || undefined,
        date: preferredDate, time: timeSlot.toLowerCase(), name: patientName.trim(),
        phone: patientPhone.trim(), note: note.trim(), acknowledged: true,
      };
      const body = JSON.stringify(input);
      if (retry.current.body !== body) retry.current = { body, key: uuid.v4() };
      const res = await apiFetch<{ receipt: { reference: string } }>("/api/public/appointment-requests", {
        method: "POST", body: JSON.stringify({ ...input, idempotencyKey: retry.current.key }),
      });
      setSuccessRef(res.receipt.reference);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not submit appointment request."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <ArrowLeft size={18} color={Colors.onSurface} />
        </Pressable>
        <View>
          <Text style={styles.headerTitle}>Book Appointment</Text>
          <Text style={styles.headerSub}>Simple 4-step clinic request</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {error ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {successRef ? (
            <View style={styles.successBox}>
              <CheckCircle2 size={24} color={Colors.onSuccessContainer} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.successTitle}>
                  Appointment Requested ({successRef})
                </Text>
                <Text style={styles.successSub}>
                  Reception will confirm your slot shortly.
                </Text>
              </View>
            </View>
          ) : null}

          {/* 1. Select Branch */}
          <View style={styles.card}>
            <Text style={styles.stepTitle}>1. Select Branch</Text>
            <View style={styles.grid2}>
              {branches.map((b) => {
                const active = b.id === branchId;
                return (
                  <Pressable
                    key={b.id}
                    onPress={() => { if (branchId !== b.id) setDoctor(""); setBranchId(b.id); }}
                    style={[styles.branchBtn, active && styles.branchBtnActive]}
                  >
                    <Text style={[styles.branchName, active && { color: Colors.primary }]}>
                      {b.name}
                    </Text>
                    <Text style={styles.branchSub} numberOfLines={1}>
                      {b.subtitle}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.stepTitle}>Preferred dentist</Text>
            <View style={styles.chipWrap}>
              {[{ id: "", name: "Any available dentist" }, ...doctors.filter(d => d.branchId === branchId)].map(d =>
                <Pressable key={d.id} onPress={() => setDoctor(d.id)} style={[styles.chip, doctor === d.id && styles.chipActive]}>
                  <Text style={[styles.chipText, doctor === d.id && styles.chipTextActive]}>{d.name}</Text>
                </Pressable>)}
            </View>
          </View>

          {/* 2. Select Service */}
          <View style={styles.card}>
            <Text style={styles.stepTitle}>2. Select Service</Text>
            <TextInput style={styles.input} placeholder="Filter services" value={serviceFilter}
              onChangeText={value => { setServiceFilter(value); setServiceId(""); }} />
            <View style={styles.chipWrap}>
              {services.filter(s => s.name.toLowerCase().includes(serviceFilter.trim().toLowerCase())).map((s) => {
                const active = s.id === serviceId;
                return (
                  <Pressable
                    key={s.id}
                    onPress={() => setServiceId(s.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {s.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* 3. Preferred Date & Time */}
          <View style={styles.card}>
            <Text style={styles.stepTitle}>3. Preferred Date & Time</Text>
            <View style={{ gap: 6 }}>
              <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
              <TextInput
                style={styles.input}
                value={preferredDate}
                onChangeText={setPreferredDate}
                placeholder="2026-12-14"
                placeholderTextColor={Colors.muted}
              />
            </View>
            <View style={{ gap: 6 }}>
              <Text style={styles.label}>Preferred time</Text>
              <View style={styles.slotGrid}>
                {TIME_SLOTS.map((slot) => {
                  const active = slot === timeSlot;
                  return (
                    <Pressable
                      key={slot}
                      onPress={() => setTimeSlot(slot)}
                      style={[styles.slotBtn, active && styles.slotBtnActive]}
                    >
                      <Text style={[styles.slotText, active && { color: Colors.primary }]}>
                        {slot}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          {/* 4. Contact & Note */}
          <View style={styles.card}>
            <Text style={styles.stepTitle}>4. Contact & Short Note</Text>
            <TextInput
              style={styles.input}
              value={patientName}
              onChangeText={setPatientName}
              placeholder="Patient Full Name"
              placeholderTextColor={Colors.muted}
            />
            <TextInput
              style={styles.input}
              value={patientPhone}
              onChangeText={setPatientPhone}
              placeholder="Mobile Number (98XXXXXXXX)"
              placeholderTextColor={Colors.muted}
              keyboardType="phone-pad"
            />
            <TextInput
              style={[styles.input, { minHeight: 70, textAlignVertical: "top" }]}
              value={note}
              onChangeText={setNote}
              placeholder="Optional note (e.g. Sensitivity on lower molar...)"
              placeholderTextColor={Colors.muted}
              multiline
            />
          </View>

          <Pressable
            style={[styles.submitBtn, busy && { opacity: 0.6 }]}
            onPress={handleSubmit}
            disabled={busy}
          >
            {busy ? (
              <ActivityIndicator color={Colors.onAccent} />
            ) : (
              <>
                <CheckCircle size={18} color={Colors.onAccent} />
                <Text style={styles.submitText}>Request Appointment</Text>
              </>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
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
    gap: 12,
  },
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
  content: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: 32 },
  errorBanner: {
    backgroundColor: Colors.errorContainer,
    borderRadius: Radii.md,
    padding: 12,
  },
  errorText: { color: Colors.onErrorContainer, fontSize: 13, fontWeight: "600" },
  successBox: {
    backgroundColor: Colors.successContainer,
    borderRadius: Radii.md,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  successTitle: { fontSize: 14, fontWeight: "700", color: Colors.onSuccessContainer },
  successSub: { fontSize: 12, color: Colors.onSuccessContainer },
  card: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.outline,
    padding: Spacing.lg,
    gap: 12,
  },
  stepTitle: { fontSize: 15, fontWeight: "700", color: Colors.onSurface },
  grid2: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  branchBtn: {
    width: "48%",
    padding: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.outline,
    backgroundColor: Colors.surfaceCard,
    gap: 3,
  },
  branchBtnActive: {
    borderWidth: 2,
    borderColor: Colors.primary,
    backgroundColor: Colors.surfaceSubtle,
  },
  branchName: { fontSize: 14, fontWeight: "700", color: Colors.onSurface },
  branchSub: { fontSize: 12, color: Colors.muted },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: Colors.outline,
    backgroundColor: Colors.surface,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 13, fontWeight: "600", color: Colors.onSurface },
  chipTextActive: { color: Colors.onPrimary },
  label: { fontSize: 12, fontWeight: "600", color: Colors.onSurface },
  input: {
    borderWidth: 1,
    borderColor: Colors.outline,
    borderRadius: Radii.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: Colors.onSurface,
    backgroundColor: Colors.surfaceCard,
  },
  slotGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  slotBtn: {
    width: "31%",
    paddingVertical: 10,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.outline,
    alignItems: "center",
    backgroundColor: Colors.surfaceCard,
  },
  slotBtnActive: {
    borderWidth: 2,
    borderColor: Colors.primary,
    backgroundColor: Colors.surfaceSubtle,
  },
  slotText: { fontSize: 12, fontWeight: "600", color: Colors.onSurface },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.accent,
    borderRadius: Radii.md,
    paddingVertical: 15,
  },
  submitText: { fontSize: 15, fontWeight: "700", color: Colors.onAccent },
});

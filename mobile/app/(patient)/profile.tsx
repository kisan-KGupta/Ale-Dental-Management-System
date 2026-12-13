import { useRouter } from "expo-router";
import { CheckCircle2, Globe, LogOut, ShieldCheck, Users } from "lucide-react-native";
import { apiFetch, type MobilePatientProfile } from "@/lib/api";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors, Radii, Spacing } from "@/constants/theme";
import { useAuth } from "@/lib/auth-context";

export default function PatientProfileScreen() {
  const router = useRouter();
  const { token, completePatientLogin, mode, patient, profiles, locale, setLocale, switchProfile, signOut, t } =
    useAuth();

  const [setup, setSetup] = useState<{ key: string; backupCodes: string[] } | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const enroll = async () => {
    setBusy(true);
    setError("");
    const path = "/api/mobile/auth/authenticator";
    try {
      if (setup) {
        const login = await apiFetch<{ token: string; patient: MobilePatientProfile; profiles: MobilePatientProfile[] }>(
          path, { method: "POST", token, body: JSON.stringify({ action: "confirm", code }) }
        );
        await completePatientLogin(login);
        setSetup(null);
        setCode("");
      } else {
        setSetup(await apiFetch<{ key: string; backupCodes: string[] }>(
          path, { method: "POST", token, body: JSON.stringify({ action: "setup" }) }
        ));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete setup.");
    } finally { setBusy(false); }
  };

  const handleSignOut = async () => {
    await signOut();
    router.replace("/sign-in");
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{t.profile}</Text>
        <Text style={styles.headerSub}>Account, family members & language</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {mode === "patient" && patient ? (
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <View>
                <Text style={styles.name}>{patient.name}</Text>
                <Text style={styles.muted}>
                  Card ID: {patient.patientNumber} · {patient.branchName}
                </Text>
              </View>
              <View style={styles.badge}>
                <ShieldCheck size={14} color={Colors.onSuccessContainer} />
                <Text style={styles.badgeText}>Active</Text>
              </View>
            </View>
            {patient.phone ? (
              <Text style={styles.muted}>Mobile: {patient.phone}</Text>
            ) : null}
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.name}>Guest Visitor</Text>
            <Text style={styles.muted}>
              Sign in with your Mobile Number or Card ID to access your personal profile.
            </Text>
          </View>
        )}

        {mode === "patient" && patient && <View style={styles.card}>
          <Text style={styles.sectionTitle}>Authenticator {patient.authenticatorEnabled ? "enabled" : ""}</Text>
          {patient.authenticatorEnabled ? <Text style={styles.muted}>Use your card ID and app code at sign-in.</Text> : <>
            <Text style={styles.muted}>After setup, use your card ID and an app code. SMS and family switching will no longer open this profile.</Text>
            {setup && <>
              <Text style={styles.sectionTitle}>Enter this key in your authenticator app</Text>
              <Text selectable>{setup.key}</Text>
              <Text style={styles.sectionTitle}>Save these recovery codes somewhere safe</Text>
              <Text selectable>{setup.backupCodes.join("  ")}</Text>
              <TextInput style={styles.profileRow} placeholder="6-digit app code" keyboardType="number-pad" value={code} onChangeText={setCode} maxLength={6} />
            </>}
            {error ? <Text style={styles.signOutText}>{error}</Text> : null}
            <Pressable disabled={busy} style={styles.profileRow} onPress={enroll}>
              <Text style={styles.profileName}>{busy ? "Please wait…" : setup ? "Verify and enable" : "Set up authenticator"}</Text>
            </Pressable>
          </>}
        </View>}

        {mode === "patient" && profiles.length > 1 ? (
          <View style={styles.card}>
            <View style={styles.iconRow}>
              <Users size={16} color={Colors.primary} />
              <Text style={styles.sectionTitle}>Switch Family Profile</Text>
            </View>
            {profiles.map((prof) => {
              const active = prof.id === patient?.id;
              return (
                <Pressable
                  key={prof.id}
                  onPress={() => switchProfile(prof.id)}
                  style={[styles.profileRow, active && styles.profileRowActive]}
                >
                  <View>
                    <Text style={styles.profileName}>{prof.name}</Text>
                    <Text style={styles.muted}>ID: {prof.patientNumber}</Text>
                  </View>
                  {active ? <CheckCircle2 size={18} color={Colors.primary} /> : null}
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <View style={styles.card}>
          <View style={styles.iconRow}>
            <Globe size={16} color={Colors.primary} />
            <Text style={styles.sectionTitle}>App Language</Text>
          </View>
          <View style={styles.langRow}>
            <Pressable
              onPress={() => setLocale("en")}
              style={[styles.langBtn, locale === "en" && styles.langBtnActive]}
            >
              <Text style={[styles.langText, locale === "en" && styles.langTextActive]}>
                English (EN)
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setLocale("ne")}
              style={[styles.langBtn, locale === "ne" && styles.langBtnActive]}
            >
              <Text style={[styles.langText, locale === "ne" && styles.langTextActive]}>
                नेपाली (NE)
              </Text>
            </Pressable>
          </View>
        </View>

        <Pressable style={styles.signOutBtn} onPress={handleSignOut}>
          <LogOut size={16} color={Colors.onErrorContainer} />
          <Text style={styles.signOutText}>
            {mode === "patient" ? t.signOut : "Go to Sign In"}
          </Text>
        </Pressable>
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
  },
  headerTitle: { fontSize: 20, fontWeight: "700", color: Colors.onSurface },
  headerSub: { fontSize: 12, color: Colors.muted, marginTop: 2 },
  content: { padding: Spacing.lg, gap: Spacing.md },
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
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  name: { fontSize: 17, fontWeight: "700", color: Colors.onSurface },
  muted: { fontSize: 13, color: Colors.muted },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.successContainer,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  badgeText: { fontSize: 11, fontWeight: "700", color: Colors.onSuccessContainer },
  iconRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: Colors.onSurface },
  profileRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.outline,
  },
  profileRowActive: { borderColor: Colors.primary, backgroundColor: Colors.surfaceSubtle },
  profileName: { fontSize: 14, fontWeight: "600", color: Colors.onSurface },
  langRow: { flexDirection: "row", gap: 8 },
  langBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.outline,
    alignItems: "center",
  },
  langBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  langText: { fontSize: 13, fontWeight: "600", color: Colors.muted },
  langTextActive: { color: Colors.onPrimary },
  signOutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.errorContainer,
    borderRadius: Radii.md,
    paddingVertical: 13,
  },
  signOutText: { fontSize: 14, fontWeight: "700", color: Colors.onErrorContainer },
});

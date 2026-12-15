import { useRouter } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as SecureStore from "expo-secure-store";
import {
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  Circle,
  CreditCard,
  LogIn,
  Phone,
  ShieldCheck,
  Stethoscope,
} from "lucide-react-native";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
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
import clinicLogo from "../assets/images/ale-dental-logo.jpg";
import { Colors, Radii, Spacing } from "@/constants/theme";
import { apiFetch, type MobilePatientProfile } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const CARD_KEY = "ale_card_device_v1";

export default function SignInScreen() {
  const router = useRouter();
  const { t, completePatientLogin, enterGuestMode, signInStaff } = useAuth();

  const [staffMode, setStaffMode] = useState(false);
  const [identifierType, setIdentifierType] = useState<"phone" | "cardId">("cardId");
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState<false | "card" | "link">(false);
  const [hasLink, setHasLink] = useState(false);
  React.useEffect(() => {
    if (Platform.OS !== "web") SecureStore.getItemAsync(CARD_KEY).then(key => setHasLink(Boolean(key))).catch(() => {});
  }, []);
  const scanHandled = useRef(false);
  const [identifier, setIdentifier] = useState("");
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [maskedPhone, setMaskedPhone] = useState<string | null>(null);
  const [simulatedOtp, setSimulatedOtp] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");

  const [verifiedData, setVerifiedData] = useState<{
    token: string;
    patient: MobilePatientProfile;
    profiles: MobilePatientProfile[];
  } | null>(null);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);

  const [staffEmail, setStaffEmail] = useState("");
  const [staffPassword, setStaffPassword] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCard = async (cardId: string, ticket?: string) => {
    if (busy) return;
    setError(null);
    if (!cardId.trim()) return setError("Enter your patient Card ID first.");
    if (Platform.OS === "web") return setError("Use the Android app for Card ID login or choose Mobile No. for SMS.");
    setBusy(true);
    setScanning(false);
    try {
      const deviceKey = ticket ? null : await SecureStore.getItemAsync(CARD_KEY);
      if (!ticket && !deviceKey) {
        setError("Tap Link this phone and scan the private setup QR at reception. You only need to do this once.");
        return;
      }
      const result = await apiFetch<{
        token: string; patient: MobilePatientProfile; profiles: MobilePatientProfile[]; deviceKey?: string;
      }>("/api/mobile/auth/card", { method: "POST", body: JSON.stringify({
        cardId: cardId.trim(), ...(ticket ? { action: "link", ticket } : { action: "login", deviceKey }),
      }) });
      if (ticket && !result.deviceKey) throw new Error("Phone setup failed. Ask reception for a fresh setup QR.");
      if (result.deviceKey) {
        await SecureStore.setItemAsync(CARD_KEY, result.deviceKey, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
        setHasLink(true);
      }
      await completePatientLogin(result);
      router.replace("/(patient)");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Card sign-in failed.");
    } finally { setBusy(false); }
  };

  const startScanner = async (mode: "link" | "card") => {
    setError(null);
    if (scanning) return setScanning(false);
    if (mode === "link" && !identifier.trim()) return setError("Enter or scan your Card ID before linking.");
    try {
      const granted = permission?.granted || (await requestPermission()).granted;
      if (!granted) return setError("Allow camera access to scan your card or the setup QR.");
      scanHandled.current = false;
      setScanning(mode);
    } catch { setError("Camera unavailable. Check camera permissions."); }
  };

  const handleRequestOtp = async () => {
    setError(null);
    if (identifierType !== "phone" || !identifier.trim()) {
      setError("Please enter your mobile number.");
      return;
    }
    setBusy(true);
    setChallengeToken(null);
    setVerifiedData(null);
    setOtpCode("");
    try {
      const res = await apiFetch<{
        challengeToken: string;
        maskedPhone: string;
        simulatedOtp?: string;
      }>("/api/mobile/auth/request-otp", {
        method: "POST",
        body: JSON.stringify({
          identifierType: "phone",
          identifier: identifier.trim(),
        }),
      });
      setChallengeToken(res.challengeToken);
      setMaskedPhone(res.maskedPhone);
      setSimulatedOtp(res.simulatedOtp ?? null);
      if (res.simulatedOtp) {
        setOtpCode(res.simulatedOtp);
      }
      setVerifiedData(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send OTP.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!challengeToken) return;
    setError(null);
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError("Enter the 6-digit verification code.");
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch<{
        token: string;
        patient: MobilePatientProfile;
        profiles: MobilePatientProfile[];
      }>("/api/mobile/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({
          challengeToken,
          code: otpCode.trim(),
        }),
      });

      if (res.profiles.length > 1) {
        setVerifiedData(res);
        setSelectedProfileId(res.patient.id);
      } else {
        await completePatientLogin(res);
        router.replace("/(patient)");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmFamilyProfile = async () => {
    if (!verifiedData || !selectedProfileId) return;
    setBusy(true);
    setError(null);
    try {
      if (selectedProfileId !== verifiedData.patient.id) {
        const switched = await apiFetch<{
          token: string;
          patient: MobilePatientProfile;
          profiles: MobilePatientProfile[];
        }>("/api/mobile/auth/select-profile", {
          method: "POST",
          token: verifiedData.token,
          body: JSON.stringify({ patientId: selectedProfileId }),
        });
        await completePatientLogin(switched);
      } else {
        await completePatientLogin(verifiedData);
      }
      router.replace("/(patient)");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open profile.");
    } finally {
      setBusy(false);
    }
  };

  const resetStaff = () => { setStaffPassword(""); setError(null); };

  const handleStaffLogin = async () => {
    setError(null);
    if (!staffEmail.trim() || !staffPassword) {
      setError("Enter your staff email and password.");
      return;
    }
    setBusy(true);
    try {
      await signInStaff(staffEmail.trim(), staffPassword);
      router.replace("/(staff)");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Staff sign-in failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleGuestBrowse = async () => {
    await enterGuestMode();
    router.replace("/(patient)");
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          {/* Brand Header */}
          <View style={styles.header}>
            <View style={styles.logoCircle}>
              <Image
                source={clinicLogo}
                alt="Ale Dental"
                style={styles.logoImage}
                resizeMode="cover"
              />
            </View>
            <Text style={styles.clinicTitle}>{t.clinicName}</Text>
            <Text style={styles.tagline}>{t.tagline}</Text>
          </View>

          {error ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {!staffMode ? (
            /* Only phone sign-in requests SMS. */
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <View>
                  <Text style={styles.cardTitle}>{t.patientSignIn}</Text>
                  <Text style={styles.cardSubtitle}>Butwal & Tansen Clinics</Text>
                </View>
                <View style={styles.badgePill}>
                  <ShieldCheck size={14} color={Colors.onPrimaryContainer} />
                  <Text style={styles.badgePillText}>{identifierType === "phone" ? "SMS OTP" : "Card login"}</Text>
                </View>
              </View>

              {/* Phone vs Card ID Toggle */}
              <View style={styles.segmentWrap}>
                <Pressable
                  disabled={busy}
                  onPress={() => {

                    setIdentifierType("phone");
                    setScanning(false);
                    setIdentifier("");
                    setChallengeToken(null);
                    setVerifiedData(null);
                    setError(null);
                  }}
                  style={[
                    styles.segmentBtn,
                    identifierType === "phone" && styles.segmentBtnActive,
                  ]}
                >
                  <Phone
                    size={15}
                    color={identifierType === "phone" ? Colors.onPrimary : Colors.muted}
                  />
                  <Text
                    style={[
                      styles.segmentText,
                      identifierType === "phone" && styles.segmentTextActive,
                    ]}
                  >
                    {t.phoneTab}
                  </Text>
                </Pressable>

                <Pressable
                  disabled={busy}
                  onPress={() => {
                    setIdentifierType("cardId");
                    setScanning(false);
                    setIdentifier("");
                    setChallengeToken(null);
                    setVerifiedData(null);
                    setError(null);
                  }}
                  style={[
                    styles.segmentBtn,
                    identifierType === "cardId" && styles.segmentBtnActive,
                  ]}
                >
                  <CreditCard
                    size={15}
                    color={identifierType === "cardId" ? Colors.onPrimary : Colors.muted}
                  />
                  <Text
                    style={[
                      styles.segmentText,
                      identifierType === "cardId" && styles.segmentTextActive,
                    ]}
                  >
                    {t.cardIdTab}
                  </Text>
                </Pressable>
              </View>

              {/* Step 1: Phone or Card ID Input */}
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>
                  {identifierType === "phone" ? "Mobile Number" : "Patient Card ID"}
                </Text>
                <View style={styles.inputWrap}>
                  {identifierType === "phone" ? (
                    <View style={styles.prefixBox}>
                      <Text style={styles.prefixText}>+977</Text>
                    </View>
                  ) : (
                    <View style={styles.prefixBox}>
                      <Text style={styles.prefixText}>ID</Text>
                    </View>
                  )}
                  <TextInput
                    style={styles.input}
                    value={identifier}
                    editable={!busy && !scanning}
                    onChangeText={value => {
                      setIdentifier(value);
                      setChallengeToken(null);
                      setVerifiedData(null);
                    }}
                    placeholder={
                      identifierType === "phone" ? "98XXXXXXXX" : "ALE-000000"
                    }
                    placeholderTextColor={Colors.muted}
                    keyboardType={identifierType === "phone" ? "phone-pad" : "default"}
                    autoCapitalize={identifierType === "cardId" ? "characters" : "none"}
                  />
                </View>
                <Text style={styles.helperText}>
                  {identifierType === "phone"
                    ? "We will send a 6-digit verification code via SMS."
                    : hasLink ? "Enter or scan your existing card. No SMS needed." : "Enter your existing Card ID. Link your personal phone once at reception."}
                </Text>

                {identifierType === "cardId" && (
                  <>
                    {scanning && <CameraView
                      style={{ height: 190, width: "100%" }}
                      facing="back"
                      barcodeScannerSettings={{ barcodeTypes: scanning === "link" ? ["qr"] : ["code128", "qr"] }}
                      onMountError={() => {
                        setScanning(false);
                        setError("Camera unavailable. Enter the ID printed on your card.");
                      }}
                      onBarcodeScanned={({ data }) => {
                        if (scanHandled.current) return;
                        scanHandled.current = true;
                        setScanning(false);
                        if (scanning === "link") {
                          const ticket = /^ALE-LINK:([a-zA-Z0-9_-]{43})$/.exec(data.trim())?.[1];
                          if (!ticket) return setError("Scan the private setup QR shown by reception.");
                          void handleCard(identifier, ticket);
                          return;
                        }
                        const value = data.trim().replace(/^https?:\/\/[^/]+\/patients\/scan\//i, "");
                        if (!/^[A-Za-z0-9_-]{3,64}$/.test(value)) {
                          setError("Scan your Ale Dental patient card or enter its ID.");
                          return;
                        }
                        setIdentifier(value);
                        if (hasLink) void handleCard(value);
                      }}
                    />}
                    <Pressable disabled={busy} style={styles.segmentBtn} onPress={() => startScanner("card")}>
                      <Text style={styles.segmentText}>{scanning ? "Close scanner" : "Scan patient barcode"}</Text>
                    </Pressable>
                    {scanning === "link" && <Text style={styles.helperText}>Point your camera at the private setup QR on the reception screen.</Text>}
                  </>
                )}

                <Pressable
                  style={[styles.primaryBtn, busy && styles.disabledBtn]}
                  onPress={() => identifierType === "phone" ? handleRequestOtp() : hasLink ? handleCard(identifier) : startScanner("link")}
                  disabled={busy || Boolean(scanning)}
                >
                  {busy && !challengeToken ? (
                    <ActivityIndicator color={Colors.onPrimary} />
                  ) : (
                    <>
                      <Text style={styles.primaryBtnText}>
                        {identifierType === "cardId" ? (hasLink ? "Sign in with Card ID" : "Link this phone") : challengeToken ? "Resend OTP" : t.sendOtp}
                      </Text>
                      <ArrowRight size={16} color={Colors.onPrimary} />
                    </>
                  )}
                </Pressable>
                {identifierType === "cardId" && !scanning && (hasLink ? <>
                  <Pressable disabled={busy} onPress={() => startScanner("link")}><Text style={styles.secondarySmall}>Scan a new setup QR</Text></Pressable>
                  <Pressable disabled={busy} onPress={() => Alert.alert("Forget this phone?", "You’ll need to link it again at reception for Card ID sign-in.", [
                    { text: "Cancel", style: "cancel" },
                    { text: "Forget", style: "destructive", onPress: async () => {
                      try { await SecureStore.deleteItemAsync(CARD_KEY); setHasLink(false); setError(null); }
                      catch { setError("Could not remove the saved phone link."); }
                    } },
                  ])}><Text style={styles.secondarySmall}>Forget this phone</Text></Pressable>
                </> : <Text style={styles.helperText}>Scan the private setup QR shown by reception. Anyone using this phone with your ID could sign in, so avoid shared devices.</Text>)}
              </View>

              {/* Step 2: OTP Verification */}
              {challengeToken && !verifiedData ? (
                <View style={styles.otpSection}>
                  <View style={styles.cardHeaderRow}>
                    <Text style={styles.label}>Enter 6-Digit OTP</Text>
                    {maskedPhone ? (
                      <Text style={styles.secondarySmall}>Sent to {maskedPhone}</Text>
                    ) : null}
                  </View>

                  {simulatedOtp ? (
                    <View style={styles.simBanner}>
                      <Text style={styles.simText}>
                        Test Mode OTP: {simulatedOtp}
                      </Text>
                    </View>
                  ) : null}

                  <TextInput
                    style={styles.otpInput}
                    value={otpCode}
                    onChangeText={setOtpCode}
                    placeholder="• • • • • •"
                    placeholderTextColor={Colors.muted}
                    keyboardType="number-pad"
                    maxLength={6}
                  />

                  <Pressable
                    style={[styles.accentBtn, busy && styles.disabledBtn]}
                    onPress={handleVerifyOtp}
                    disabled={busy}
                  >
                    {busy ? (
                      <ActivityIndicator color={Colors.onAccent} />
                    ) : (
                      <Text style={styles.accentBtnText}>{t.verifyContinue}</Text>
                    )}
                  </Pressable>
                </View>
              ) : null}

              {/* Step 3: Family Profile Picker (when shared phone has 2+ patients) */}
              {verifiedData && verifiedData.profiles.length > 1 ? (
                <View style={styles.otpSection}>
                  <Text style={styles.label}>Who is signing in?</Text>
                  <View style={{ gap: 8 }}>
                    {verifiedData.profiles.map((prof) => {
                      const active = selectedProfileId === prof.id;
                      const initials = prof.name
                        .split(" ")
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join("")
                        .toUpperCase();
                      return (
                        <Pressable
                          key={prof.id}
                          onPress={() => setSelectedProfileId(prof.id)}
                          style={[
                            styles.profileRow,
                            active && styles.profileRowActive,
                          ]}
                        >
                          <View style={styles.profileLeft}>
                            <View
                              style={[
                                styles.avatarCircle,
                                active
                                  ? { backgroundColor: Colors.primary }
                                  : { backgroundColor: Colors.accentContainer },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.avatarText,
                                  {
                                    color: active
                                      ? Colors.onPrimary
                                      : Colors.onAccentContainer,
                                  },
                                ]}
                              >
                                {initials}
                              </Text>
                            </View>
                            <View>
                              <Text style={styles.profileName}>{prof.name}</Text>
                              <Text style={styles.profileMeta}>
                                ID: {prof.patientNumber}
                                {prof.age ? ` · ${prof.age} yrs` : ""}
                              </Text>
                            </View>
                          </View>
                          {active ? (
                            <CheckCircle2 size={18} color={Colors.primary} />
                          ) : (
                            <Circle size={18} color={Colors.muted} />
                          )}
                        </Pressable>
                      );
                    })}
                  </View>

                  <Pressable
                    style={[styles.primaryBtn, busy && styles.disabledBtn]}
                    onPress={handleConfirmFamilyProfile}
                    disabled={busy}
                  >
                    <Text style={styles.primaryBtnText}>Continue</Text>
                    <ArrowRight size={16} color={Colors.onPrimary} />
                  </Pressable>
                </View>
              ) : null}
            </View>
          ) : (
            /* Staff & Doctor Sign-In Card */
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <View>
                  <Text style={styles.cardTitle}>Doctor & Staff Sign In</Text>
                  <Text style={styles.cardSubtitle}>Clinic staff credentials required</Text>
                </View>
                <Pressable onPress={() => { setStaffMode(false); resetStaff(); }}>
                  <Text style={styles.linkText}>Back to Patient</Text>
                </Pressable>
              </View>


              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Staff Email</Text>
                <TextInput
                  style={styles.plainInput}
                  value={staffEmail}
                  onChangeText={setStaffEmail}
                  placeholder="doctor@aledental.com.np"
                  placeholderTextColor={Colors.muted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Password</Text>
                <TextInput
                  style={styles.plainInput}
                  value={staffPassword}
                  onChangeText={setStaffPassword}
                  placeholder="••••••••••••"
                  placeholderTextColor={Colors.muted}
                  secureTextEntry
                />
              </View>

              <Pressable
                style={[styles.primaryBtn, busy && styles.disabledBtn]}
                onPress={handleStaffLogin}
                disabled={busy}
              >
                {busy ? (
                  <ActivityIndicator color={Colors.onPrimary} />
                ) : (
                  <>
                    <LogIn size={16} color={Colors.onPrimary} />
                    <Text style={styles.primaryBtnText}>Sign in</Text>
                  </>
                )}
              </Pressable>
            </View>
          )}

          {/* Secondary Guest CTA */}
          <Pressable style={styles.guestBtn} onPress={handleGuestBrowse}>
            <CalendarPlus size={16} color={Colors.secondary} />
            <Text style={styles.guestBtnText}>{t.browseGuest}</Text>
          </Pressable>

          {/* Discreet Staff Footer Link */}
          <Pressable
            style={styles.footerLink}
            onPress={() => {
              setScanning(false);
                resetStaff();
                setStaffMode(!staffMode);
              setError(null);
            }}
          >
            <Stethoscope size={14} color={Colors.muted} />
            <Text style={styles.footerText}>
              {staffMode ? "Patient sign-in · Card ID or mobile number" : t.staffLink}
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.surface },
  container: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xl,
    gap: Spacing.lg,
    flexGrow: 1,
    justifyContent: "space-between",
  },
  header: { alignItems: "center", gap: 6, paddingTop: 4 },
  logoCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: Colors.surfaceCard,
    borderWidth: 1,
    borderColor: Colors.outline,
    padding: 4,
    overflow: "hidden",
  },
  logoImage: { width: "100%", height: "100%", borderRadius: 40 },
  clinicTitle: { fontSize: 24, fontWeight: "700", color: Colors.primary, marginTop: 4 },
  tagline: { fontSize: 14, color: Colors.muted },
  errorBanner: {
    backgroundColor: Colors.errorContainer,
    borderRadius: Radii.md,
    padding: 12,
  },
  errorText: { color: Colors.onErrorContainer, fontSize: 13, fontWeight: "600" },
  card: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.outline,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  cardTitle: { fontSize: 17, fontWeight: "700", color: Colors.onSurface },
  cardSubtitle: { fontSize: 12, color: Colors.muted, marginTop: 2 },
  badgePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.primaryContainer,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.full,
  },
  badgePillText: { fontSize: 11, fontWeight: "600", color: Colors.onPrimaryContainer },
  segmentWrap: {
    flexDirection: "row",
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.outline,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: Radii.sm,
  },
  segmentBtnActive: { backgroundColor: Colors.primary },
  segmentText: { fontSize: 13, fontWeight: "600", color: Colors.muted },
  segmentTextActive: { color: Colors.onPrimary },
  fieldGroup: { gap: 8 },
  label: { fontSize: 13, fontWeight: "600", color: Colors.onSurface },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.outline,
    borderRadius: Radii.md,
    overflow: "hidden",
    backgroundColor: Colors.surfaceCard,
  },
  prefixBox: {
    backgroundColor: Colors.surfaceSubtle,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRightWidth: 1,
    borderRightColor: Colors.outline,
  },
  prefixText: { fontSize: 14, fontWeight: "700", color: Colors.primary },
  input: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: Colors.onSurface,
  },
  plainInput: {
    borderWidth: 1,
    borderColor: Colors.outline,
    borderRadius: Radii.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: Colors.onSurface,
    backgroundColor: Colors.surfaceCard,
  },
  helperText: { fontSize: 12, color: Colors.muted },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  primaryBtnText: { fontSize: 14, fontWeight: "700", color: Colors.onPrimary },
  accentBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.accent,
    borderRadius: Radii.md,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  accentBtnText: { fontSize: 14, fontWeight: "700", color: Colors.onAccent },
  disabledBtn: { opacity: 0.6 },
  otpSection: {
    borderTopWidth: 1,
    borderTopColor: Colors.outline,
    paddingTop: Spacing.md,
    gap: 10,
  },
  secondarySmall: { fontSize: 12, fontWeight: "600", color: Colors.secondary },
  simBanner: {
    backgroundColor: Colors.warningContainer,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.sm,
  },
  simText: { fontSize: 12, fontWeight: "700", color: Colors.onWarningContainer },
  otpInput: {
    borderWidth: 1,
    borderColor: Colors.primary,
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: Radii.md,
    paddingVertical: 12,
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: 8,
    textAlign: "center",
    color: Colors.primary,
  },
  profileRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 10,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.outline,
    backgroundColor: Colors.surfaceCard,
  },
  profileRowActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.surfaceSubtle,
  },
  profileLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 12, fontWeight: "700" },
  profileName: { fontSize: 14, fontWeight: "600", color: Colors.onSurface },
  profileMeta: { fontSize: 12, color: Colors.muted },
  linkText: { fontSize: 13, fontWeight: "600", color: Colors.secondary },
  guestBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
  },
  guestBtnText: { fontSize: 14, fontWeight: "600", color: Colors.secondary },
  footerLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingBottom: 6,
  },
  footerText: { fontSize: 13, color: Colors.muted },
});

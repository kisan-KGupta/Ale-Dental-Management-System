import clinicLogo from "../../assets/images/ale-dental-logo.jpg";
import { useRouter } from "expo-router";
import { BadgeCheck, Building2, QrCode } from "lucide-react-native";
import QRCode from "qrcode";
import React, { useMemo } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { Colors, Radii, Spacing } from "@/constants/theme";
import { useAuth } from "@/lib/auth-context";

function QrMatrixSvg({ value, size = 180 }: { value: string; size?: number }) {
  const { pathData, moduleCount } = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: "M" });
    const count = qr.modules.size;
    const data = qr.modules.data;
    const paths: string[] = [];
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (data[r * count + c]) {
          paths.push(`M${c},${r}h1v1h-1z`);
        }
      }
    }
    return { pathData: paths.join(""), moduleCount: count };
  }, [value]);

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${moduleCount} ${moduleCount}`}>
      <Path d={pathData} fill={Colors.primary} />
    </Svg>
  );
}

export default function MyDigitalCardScreen() {
  const router = useRouter();
  const { mode, patient } = useAuth();

  if (mode !== "patient" || !patient) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.emptyWrap}>
          <QrCode size={48} color={Colors.primary} />
          <Text style={styles.emptyTitle}>Sign in to view your Digital Card</Text>
          <Text style={styles.emptyText}>
            Your digital patient card lets receptionists scan your QR or Card ID for
            instant check-in.
          </Text>
          <Pressable style={styles.primaryBtn} onPress={() => router.replace("/sign-in")}>
            <Text style={styles.primaryBtnText}>Sign In with Phone or Card ID</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const qrPayload = patient.qrToken || patient.patientNumber;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>My Digital Card</Text>
          <Text style={styles.headerSub}>Show at reception for instant check-in</Text>
        </View>
        <View style={styles.verifiedBadge}>
          <BadgeCheck size={14} color={Colors.onSuccessContainer} />
          <Text style={styles.verifiedText}>Verified</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          {/* Top Brand Row */}
          <View style={styles.cardTopRow}>
            <View style={styles.brandRow}>
              <Image
                source={clinicLogo}
                alt="Ale Dental"
                style={styles.logoSmall}
              />
              <View>
                <Text style={styles.brandName}>ALE DENTAL CLINIC</Text>
                <Text style={styles.brandSub}>Patient Health Card</Text>
              </View>
            </View>
            <View style={styles.idPill}>
              <Text style={styles.idPillText}>{patient.patientNumber}</Text>
            </View>
          </View>

          {/* Patient Info */}
          <View style={styles.patientInfo}>
            <Text style={styles.patientName}>{patient.name}</Text>
            <View style={styles.metaLine}>
              <Text style={styles.metaText}>
                {patient.age ? `${patient.age} yrs` : "Patient"}
                {patient.gender ? ` · ${patient.gender}` : ""}
              </Text>
              {patient.phone ? (
                <Text style={styles.metaText}> · {patient.phone}</Text>
              ) : null}
            </View>
            <View style={styles.branchLine}>
              <Building2 size={14} color={Colors.primaryContainer} />
              <Text style={styles.branchText}>{patient.branchName}</Text>
            </View>
          </View>

          {/* White QR Block */}
          <View style={styles.qrBlock}>
            <QrMatrixSvg value={qrPayload} size={184} />
            <Text style={styles.qrCaption}>{patient.patientNumber}</Text>
          </View>
        </View>

        <View style={styles.tipCard}>
          <Text style={styles.tipTitle}>Fast Reception Check-In</Text>
          <Text style={styles.tipBody}>
            Show this QR code at Butwal or Tansen reception. You can also use your Card
            ID ({patient.patientNumber}) to sign in on any device.
          </Text>
        </View>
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
  headerTitle: { fontSize: 20, fontWeight: "700", color: Colors.onSurface },
  headerSub: { fontSize: 12, color: Colors.muted, marginTop: 2 },
  verifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.successContainer,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.full,
  },
  verifiedText: { fontSize: 11, fontWeight: "600", color: Colors.onSuccessContainer },
  content: { padding: Spacing.lg, gap: Spacing.lg },
  card: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    gap: Spacing.lg,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  logoSmall: { width: 38, height: 38, borderRadius: 19, backgroundColor: "#fff" },
  brandName: { fontSize: 13, fontWeight: "700", color: Colors.onPrimary, letterSpacing: 0.5 },
  brandSub: { fontSize: 11, color: Colors.primaryContainer },
  idPill: {
    backgroundColor: Colors.accent,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.full,
  },
  idPillText: { fontSize: 12, fontWeight: "700", color: Colors.onAccent },
  patientInfo: { gap: 4 },
  patientName: { fontSize: 22, fontWeight: "700", color: Colors.onPrimary },
  metaLine: { flexDirection: "row", alignItems: "center" },
  metaText: { fontSize: 13, color: Colors.primaryContainer },
  branchLine: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  branchText: { fontSize: 13, color: Colors.primaryContainer, fontWeight: "600" },
  qrBlock: {
    backgroundColor: "#FFFFFF",
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    alignItems: "center",
    gap: 10,
  },
  qrCaption: {
    fontSize: 15,
    fontWeight: "700",
    color: Colors.primary,
    letterSpacing: 2,
  },
  tipCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.outline,
    padding: Spacing.lg,
    gap: 6,
  },
  tipTitle: { fontSize: 14, fontWeight: "700", color: Colors.onSurface },
  tipBody: { fontSize: 13, color: Colors.muted, lineHeight: 19 },
  emptyWrap: {
    flex: 1,
    padding: Spacing.xl,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: Colors.onSurface, textAlign: "center" },
  emptyText: { fontSize: 14, color: Colors.muted, textAlign: "center", lineHeight: 20 },
  primaryBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.md,
    paddingHorizontal: 20,
    paddingVertical: 13,
    marginTop: 6,
  },
  primaryBtnText: { fontSize: 14, fontWeight: "700", color: Colors.onPrimary },
});

import { useRouter } from "expo-router";
import {
  Bell,
  Building2,
  CalendarCheck,
  CalendarPlus,
  MapPin,
  Megaphone,
  Phone,
} from "lucide-react-native";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors, Radii, Spacing } from "@/constants/theme";
import { apiFetch, type PatientDashboardResponse } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export default function PatientHomeScreen() {
  const router = useRouter();
  const { mode, token, patient, locale, setLocale, t } = useAuth();
  const [dashboard, setDashboard] = useState<PatientDashboardResponse | null>(null);
  const [publicNotices, setPublicNotices] = useState<
    Array<{ id: string; title: string; content: string; branchName: string }>
  >([]);
  const [publicBranches, setPublicBranches] = useState<PatientDashboardResponse["branches"]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback((signal?: AbortSignal) => {
    const request = mode === "patient" && token
      ? apiFetch<PatientDashboardResponse>("/api/mobile/patient/dashboard", { token, signal })
          .then(result => { if (!signal?.aborted) setDashboard(result); })
      : Promise.all([
          apiFetch<{ notices: Array<{ id: string; title: string; content: string; branchName: string }> }>(
            "/api/public/notices", { signal }),
          apiFetch<{ branches: Array<{ id: string; name: string; address?: string | null; phone?: string | null }> }>(
            "/api/public/appointment-requests", { signal }),
        ]).then(([notices, catalogue]) => {
          if (!signal?.aborted) {
            setPublicNotices(notices.notices.slice(0, 4));
            setPublicBranches(catalogue.branches.map(branch => ({
              ...branch, address: branch.address ?? "", phone: branch.phone ?? "",
            })));
          }
        });
    return request.then(() => { if (!signal?.aborted) setError(""); })
      .catch(err => {
        if (!signal?.aborted) setError(err instanceof Error ? err.message : "Unable to load your clinic. Pull down to retry.");
      }).finally(() => {
        if (!signal?.aborted) { setLoading(false); setRefreshing(false); }
      });
  }, [mode, token]);

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const firstName =
    (dashboard?.patient.name ?? patient?.name)?.split(" ")[0] || "Guest";
  const branchName =
    dashboard?.patient.branchName ?? patient?.branchName ?? "Ale Dental Clinics";
  const unreadCount = dashboard?.unreadNotificationCount ?? 0;
  const notices = dashboard?.notices ?? publicNotices;
  const branches = dashboard?.branches ?? publicBranches;

  return (
    <SafeAreaView style={styles.safe}>
      {/* Sticky Top Header */}
      <View style={styles.header}>
        <View style={{ gap: 4 }}>
          <Text style={styles.greeting}>Namaste, {firstName}</Text>
          <View style={styles.branchPill}>
            <MapPin size={12} color={Colors.onPrimaryContainer} />
            <Text style={styles.branchPillText}>{branchName}</Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <View style={styles.langToggle}>
            <Pressable
              onPress={() => setLocale("en")}
              style={[styles.langBtn, locale === "en" && styles.langBtnActive]}
            >
              <Text style={[styles.langText, locale === "en" && styles.langTextActive]}>
                EN
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setLocale("ne")}
              style={[styles.langBtn, locale === "ne" && styles.langBtnActive]}
            >
              <Text style={[styles.langText, locale === "ne" && styles.langTextActive]}>
                नेपाली
              </Text>
            </Pressable>
          </View>

          <Pressable
            style={styles.bellBtn}
            onPress={() => router.push("/notifications")}
            accessibilityLabel="Notifications"
          >
            <Bell size={18} color={Colors.onSurface} />
            {unreadCount > 0 ? (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>
                  {unreadCount > 9 ? "9+" : unreadCount}
                </Text>
              </View>
            ) : null}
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
              loadData();
            }}
          />
        }
      >
        {/* Warm Orange Book Appointment CTA Card */}
        <Pressable style={styles.ctaCard} onPress={() => router.push("/book")}>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.ctaKicker}>NEED A DENTAL CHECK-UP?</Text>
            <Text style={styles.ctaTitle}>{t.bookAppointment}</Text>
            <Text style={styles.ctaSubtitle}>{t.bookSubtitle}</Text>
          </View>
          <View style={styles.ctaIconCircle}>
            <CalendarPlus size={20} color={Colors.onPrimary} />
          </View>
        </Pressable>

        {error ? <Text accessibilityRole="alert" style={styles.cardMuted}>{error}</Text> : null}
        {loading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginVertical: 16 }} />
        ) : null}

        {/* Upcoming Visit & Follow-Up */}
        {mode === "patient" ? (
          <View style={styles.section}>
            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>{t.upcomingVisit}</Text>
              {dashboard?.upcomingAppointment || dashboard?.nextFollowUp ? (
                <View style={styles.confirmedBadge}>
                  <Text style={styles.confirmedText}>Scheduled</Text>
                </View>
              ) : null}
            </View>

            {dashboard?.upcomingAppointment ? (
              <View style={styles.card}>
                <View style={styles.visitTop}>
                  <View style={styles.dateBox}>
                    <Text style={styles.dateMonth}>
                      {dashboard.upcomingAppointment.date.slice(5, 7)}
                    </Text>
                    <Text style={styles.dateDay}>
                      {dashboard.upcomingAppointment.date.slice(8, 10)}
                    </Text>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.cardTitle}>
                      {dashboard.upcomingAppointment.serviceName}
                    </Text>
                    <Text style={styles.cardMuted}>
                      Dr. {dashboard.upcomingAppointment.doctorName} ·{" "}
                      {dashboard.upcomingAppointment.startTime}
                    </Text>
                  </View>
                </View>

                <View style={styles.metaRow}>
                  <Building2 size={14} color={Colors.muted} />
                  <Text style={styles.cardMuted}>
                    {dashboard.upcomingAppointment.branchName}
                  </Text>
                </View>

                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => router.push("/book")}
                >
                  <CalendarCheck size={16} color={Colors.primary} />
                  <Text style={styles.secondaryBtnText}>{t.confirmReschedule}</Text>
                </Pressable>
              </View>
            ) : dashboard?.nextFollowUp ? (
              <View style={styles.card}>
                <View style={styles.visitTop}>
                  <View style={styles.dateBox}>
                    <Text style={styles.dateMonth}>DUE</Text>
                    <Text style={styles.dateDay}>
                      {dashboard.nextFollowUp.date.slice(8, 10)}
                    </Text>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.cardTitle}>{dashboard.nextFollowUp.reason}</Text>
                    <Text style={styles.cardMuted}>
                      Dr. {dashboard.nextFollowUp.doctorName} ·{" "}
                      {dashboard.nextFollowUp.date}
                    </Text>
                  </View>
                </View>
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => router.push("/(patient)/records")}
                >
                  <CalendarCheck size={16} color={Colors.primary} />
                  <Text style={styles.secondaryBtnText}>View Follow-Ups</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>No upcoming visit scheduled</Text>
                <Text style={styles.cardMuted}>
                  Tap Book Appointment above to request your next dental check-up.
                </Text>
              </View>
            )}
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Browsing as Guest</Text>
            <Text style={styles.cardMuted}>
              Sign in with your Mobile Number or Card ID to view your Digital Card,
              Follow-Ups, Lab Reports, and Bills.
            </Text>
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => router.replace("/sign-in")}
            >
              <Text style={styles.secondaryBtnText}>Sign In with Phone or Card ID</Text>
            </Pressable>
          </View>
        )}

        {/* Clinic Notices */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t.clinicNotices}</Text>
          {notices.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.cardMuted}>No active clinic notices right now.</Text>
            </View>
          ) : (
            notices.map((notice) => (
              <View key={notice.id} style={styles.noticeCard}>
                <View style={styles.noticeIcon}>
                  <Megaphone size={16} color={Colors.onAccentContainer} />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={styles.noticeTitle}>{notice.title}</Text>
                  <Text style={styles.cardMuted} numberOfLines={2}>
                    {notice.content}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>

        {/* Branches Quick Access */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Our Clinics</Text>
          {branches.map((branch) => (
            <View key={branch.id} style={styles.branchCard}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.noticeTitle}>{branch.name}</Text>
                <Text style={styles.cardMuted}>{branch.address}</Text>
              </View>
              {branch.phone ? <Pressable accessibilityRole="button" accessibilityLabel={"Call " + branch.name}
                onPress={() => void Linking.openURL("tel:" + branch.phone).catch(() => setError("Unable to open your phone app."))}
                style={styles.phoneBadge}>
                <Phone size={12} color={Colors.primary} />
                <Text style={styles.phoneText}>{branch.phone}</Text>
              </Pressable> : null}
            </View>
          ))}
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
    backgroundColor: Colors.surface,
  },
  greeting: { fontSize: 19, fontWeight: "700", color: Colors.onSurface },
  branchPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    backgroundColor: Colors.primaryContainer,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  branchPillText: { fontSize: 11, fontWeight: "600", color: Colors.onPrimaryContainer },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  langToggle: {
    flexDirection: "row",
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: Colors.outline,
    padding: 2,
  },
  langBtn: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: Radii.full },
  langBtnActive: { backgroundColor: Colors.primary },
  langText: { fontSize: 11, fontWeight: "600", color: Colors.muted },
  langTextActive: { color: Colors.onPrimary },
  bellBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.surfaceCard,
    borderWidth: 1,
    borderColor: Colors.outline,
    alignItems: "center",
    justifyContent: "center",
  },
  bellBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.accent,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  bellBadgeText: { fontSize: 10, fontWeight: "700", color: Colors.onAccent },
  content: { padding: Spacing.lg, gap: Spacing.lg, paddingBottom: 32 },
  ctaCard: {
    backgroundColor: Colors.accent,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  ctaKicker: { fontSize: 10, fontWeight: "700", color: Colors.onAccent, letterSpacing: 0.6 },
  ctaTitle: { fontSize: 20, fontWeight: "700", color: Colors.onAccent },
  ctaSubtitle: { fontSize: 12, color: Colors.onAccent },
  ctaIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  section: { gap: Spacing.sm },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: Colors.onSurface },
  confirmedBadge: {
    backgroundColor: Colors.successContainer,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  confirmedText: { fontSize: 11, fontWeight: "600", color: Colors.onSuccessContainer },
  card: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.outline,
    padding: Spacing.lg,
    gap: 12,
  },
  visitTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  dateBox: {
    width: 46,
    height: 46,
    borderRadius: Radii.md,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  dateMonth: { fontSize: 10, fontWeight: "700", color: Colors.onPrimary },
  dateDay: { fontSize: 16, fontWeight: "700", color: Colors.onPrimary },
  cardTitle: { fontSize: 15, fontWeight: "700", color: Colors.onSurface },
  cardMuted: { fontSize: 13, color: Colors.muted },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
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
  noticeCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.outline,
    padding: 14,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  noticeIcon: {
    width: 36,
    height: 36,
    borderRadius: Radii.md,
    backgroundColor: Colors.accentContainer,
    alignItems: "center",
    justifyContent: "center",
  },
  noticeTitle: { fontSize: 14, fontWeight: "600", color: Colors.onSurface },
  branchCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.outline,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  phoneBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.surfaceSubtle,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.full,
  },
  phoneText: { fontSize: 12, fontWeight: "600", color: Colors.primary },
});

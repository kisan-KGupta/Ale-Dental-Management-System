import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import React, { createContext, useContext, useEffect, useState } from "react";
import { Platform } from "react-native";
import { apiFetch, type MobilePatientProfile } from "./api";
import { STRINGS, type Locale } from "./i18n";

export type AuthMode = "none" | "guest" | "patient" | "staff";

export interface StaffUser {
  id: string;
  name: string;
  email: string;
}

interface StoredSession {
  mode: AuthMode;
  token: string | null;
  patient?: MobilePatientProfile | null;
  profiles?: MobilePatientProfile[];
  staff?: StaffUser | null;
}

const SESSION_KEY = "ale_dental_mobile_session_v1";
const LOCALE_KEY = "ale_dental_mobile_locale_v1";

async function saveSecure(key: string, value: string) {
  if (Platform.OS === "web") {
    await AsyncStorage.setItem(key, value);
  } else {
    await SecureStore.setItemAsync(key, value);
  }
}

async function readSecure(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    return AsyncStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function deleteSecure(key: string) {
  if (Platform.OS === "web") {
    await AsyncStorage.removeItem(key);
  } else {
    await SecureStore.deleteItemAsync(key);
  }
}

interface AuthContextValue {
  ready: boolean;
  mode: AuthMode;
  token: string | null;
  patient: MobilePatientProfile | null;
  profiles: MobilePatientProfile[];
  staff: StaffUser | null;
  locale: Locale;
  t: (typeof STRINGS)["en"];
  setLocale: (next: Locale) => void;
  enterGuestMode: () => Promise<void>;
  completePatientLogin: (data: {
    token: string;
    patient: MobilePatientProfile;
    profiles: MobilePatientProfile[];
  }) => Promise<void>;
  switchProfile: (patientId: string) => Promise<void>;
  signInStaff: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<AuthMode>("none");
  const [token, setToken] = useState<string | null>(null);
  const [patient, setPatient] = useState<MobilePatientProfile | null>(null);
  const [profiles, setProfiles] = useState<MobilePatientProfile[]>([]);
  const [staff, setStaff] = useState<StaffUser | null>(null);
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    (async () => {
      try {
        const [rawSession, rawLocale] = await Promise.all([
          readSecure(SESSION_KEY),
          AsyncStorage.getItem(LOCALE_KEY),
        ]);
        if (rawLocale === "en" || rawLocale === "ne") {
          setLocaleState(rawLocale);
        }
        if (rawSession) {
          const parsed = JSON.parse(rawSession) as StoredSession;
          setMode(parsed.mode ?? "none");
          setToken(parsed.token ?? null);
          setPatient(parsed.patient ?? null);
          setProfiles(parsed.profiles ?? []);
          setStaff(parsed.staff ?? null);
        }
      } catch {
        // An unreadable or outdated saved session should return to sign-in.
        setMode("none");
        setToken(null);
        setPatient(null);
        setProfiles([]);
        setStaff(null);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const persistSession = async (next: StoredSession) => {
    setMode(next.mode);
    setToken(next.token);
    setPatient(next.patient ?? null);
    setProfiles(next.profiles ?? []);
    setStaff(next.staff ?? null);
    await saveSecure(SESSION_KEY, JSON.stringify(next));
  };

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    AsyncStorage.setItem(LOCALE_KEY, next).catch(() => {});
  };

  const enterGuestMode = async () => {
    await persistSession({ mode: "guest", token: null });
  };

  const completePatientLogin = async (data: {
    token: string;
    patient: MobilePatientProfile;
    profiles: MobilePatientProfile[];
  }) => {
    await persistSession({
      mode: "patient",
      token: data.token,
      patient: data.patient,
      profiles: data.profiles,
      staff: null,
    });
  };

  const switchProfile = async (patientId: string) => {
    if (!token || mode !== "patient") return;
    const data = await apiFetch<{
      token: string;
      patient: MobilePatientProfile;
      profiles: MobilePatientProfile[];
    }>("/api/mobile/auth/select-profile", {
      method: "POST",
      token,
      body: JSON.stringify({ patientId }),
    });
    await completePatientLogin(data);
  };

  const signInStaff = async (email: string, password: string) => {
    const res = await apiFetch<{
      token?: string;
      user?: { id: string; name: string; email: string };
    }>("/api/mobile/auth/staff", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    if (!res.token || !res.user) {
      throw new Error("Staff sign-in failed. Verify email and password.");
    }

    await persistSession({
      mode: "staff",
      token: res.token,
      staff: res.user,
      patient: null,
      profiles: [],
    });
  };

  const signOut = async () => {
    setMode("none");
    setToken(null);
    setPatient(null);
    setProfiles([]);
    setStaff(null);
    await deleteSecure(SESSION_KEY);
  };

  return (
    <AuthContext.Provider
      value={{
        ready,
        mode,
        token,
        patient,
        profiles,
        staff,
        locale,
        t: STRINGS[locale],
        setLocale,
        enterGuestMode,
        completePatientLogin,
        switchProfile,
        signInStaff,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

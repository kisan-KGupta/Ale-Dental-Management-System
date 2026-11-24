export type CardPhotoUploadSession = {
  token: string;
  patientId: string;
  patientNumber: string;
  patientName: string;
  branchId?: string | null;
  cardPhotoUrl?: string | null;
  cardPhotoName?: string | null;
  uploadedAt?: string | null;
  createdAt: number;
};

// In-memory session cache for real-time mobile QR uploads
const sessionsMap = new Map<string, CardPhotoUploadSession>();

// Cleanup stale sessions older than 2 hours
function cleanupStaleSessions() {
  const now = Date.now();
  for (const [token, session] of sessionsMap.entries()) {
    if (now - session.createdAt > 1000 * 60 * 60 * 2) {
      sessionsMap.delete(token);
    }
  }
}

export function registerUploadSession(session: {
  token: string;
  patientId: string;
  patientNumber: string;
  patientName: string;
  branchId?: string | null;
}): CardPhotoUploadSession {
  cleanupStaleSessions();
  const newSession: CardPhotoUploadSession = {
    ...session,
    createdAt: Date.now(),
  };
  sessionsMap.set(session.token, newSession);
  return newSession;
}

export function getUploadSession(token: string): CardPhotoUploadSession | null {
  cleanupStaleSessions();
  return sessionsMap.get(token) ?? null;
}

export function saveUploadedPhoto(
  token: string,
  cardPhotoUrl: string,
  cardPhotoName?: string
): CardPhotoUploadSession | null {
  const session = sessionsMap.get(token);
  if (!session) {
    // If token wasn't registered in advance, create a session
    const fallback: CardPhotoUploadSession = {
      token,
      patientId: "",
      patientNumber: "",
      patientName: "",
      cardPhotoUrl,
      cardPhotoName: cardPhotoName || "Mobile_Treatment_Card.jpg",
      uploadedAt: new Date().toISOString(),
      createdAt: Date.now(),
    };
    sessionsMap.set(token, fallback);
    return fallback;
  }

  session.cardPhotoUrl = cardPhotoUrl;
  session.cardPhotoName = cardPhotoName || `TreatmentCard_${session.patientNumber.replace(/[\/\\#]/g, "-")}.jpg`;
  session.uploadedAt = new Date().toISOString();
  sessionsMap.set(token, session);
  return session;
}

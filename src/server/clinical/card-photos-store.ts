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
  const session = getUploadSession(token);
  if (!session) return null;

  session.cardPhotoUrl = cardPhotoUrl;
  session.cardPhotoName = cardPhotoName || `TreatmentCard_${session.patientNumber.replace(/[\/\\#]/g, "-")}.jpg`;
  session.uploadedAt = new Date().toISOString();
  sessionsMap.set(token, session);
  return session;
}

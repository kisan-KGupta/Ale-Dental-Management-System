// Only the authenticated lookup route may be resumed after staff sign-in.
export function staffReturnPath(value?: string) {
  return value && /^\/patients\/scan\/[a-f0-9]{64}$/.test(value) ? value : "/app/live-dashboard";
}

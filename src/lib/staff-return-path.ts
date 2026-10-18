// Only authenticated, token-shaped lookup routes may be resumed after sign-in.
export function staffReturnPath(value?: string) {
  return value && /^\/(?:patients\/scan|lab\/reports\/scan)\/[a-f0-9]{64}$/.test(value) ? value : "/app/live-dashboard";
}

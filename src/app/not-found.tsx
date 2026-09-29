import Link from "next/link";
import { Logo } from "@/components/brand/logo";
export default function NotFound() {
  return (
    <main className="standalone">
      <Logo />
      <span className="eyebrow">404 · A SMALL DETOUR</span>
      <h1>Let’s find your way back.</h1>
      <p>We couldn’t find that page.</p>
      <Link href="/" className="button">
        Back to home
      </Link>
    </main>
  );
}

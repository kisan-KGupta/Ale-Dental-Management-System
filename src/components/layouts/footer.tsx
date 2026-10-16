import Link from "next/link";
import { Logo } from "@/components/brand/logo";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Logo light />
            <p>
              A little care today.
              <br />
              More reasons to smile tomorrow.
            </p>
          </div>
          <div>
            <h3>Explore</h3>
            <Link href="/services">Our services</Link>
            <Link href="/branches">Our branches</Link>
            <Link href="/about">About Ale Dental</Link>
            <Link href="/login">Staff workspace</Link>
          </div>
          <div>
            <h3>Your next visit</h3>
            <Link href="/book">Request an appointment</Link>
            <Link href="/contact">Get in touch</Link>
            <Link href="/#questions">Common questions</Link>
          </div>
          <div className="footer-note">
            <span className="overline">MADE FOR CONNECTED CARE</span>
            <p>
              One patient journey.
              <br />
              Across every branch.
            </p>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Ale Dental · Website preview</span>
          <span>
            Development preview. Use fictional details. Appointment requests need staff confirmation.
          </span>
          <Link href="/privacy">About your data</Link>
        </div>
      </div>
    </footer>
  );
}

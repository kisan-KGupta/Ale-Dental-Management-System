import Image from "next/image";
import Link from "next/link";

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link
      href="/"
      className={`brand ${light ? "brand-light" : ""}`}
      aria-label="Ale Dental home"
    >
      <Image
        src="/brand/ale-dental-logo.jpg"
        width={49}
        height={50}
        alt=""
        priority
        unoptimized
      />
      <span>
        Ale Dental<small>CARE FOR YOUR SMILE</small>
      </span>
    </Link>
  );
}

import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { DemoSessionProvider } from "@/features/workspace/demo-session";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Ale Dental — A little care. A lot more smile.",
    template: "%s | Ale Dental",
  },
  description:
    "Explore the Ale Dental website preview and appointment request experience.",
  robots: { index: false, follow: false },
  icons: { icon: "/brand/ale-dental-logo.jpg" },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={plusJakarta.variable}>
      <body className={plusJakarta.className}>
        <DemoSessionProvider>{children}</DemoSessionProvider>
      </body>
    </html>
  );
}

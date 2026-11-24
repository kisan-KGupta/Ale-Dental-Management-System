import type { Metadata } from "next";
import "./globals.css";
import { DemoSessionProvider } from "@/features/workspace/demo-session";
import { LanguageProvider } from "@/lib/i18n/language-context";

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
    <html lang="en">
      <body>
        <DemoSessionProvider>
          <LanguageProvider>{children}</LanguageProvider>
        </DemoSessionProvider>
      </body>
    </html>
  );
}

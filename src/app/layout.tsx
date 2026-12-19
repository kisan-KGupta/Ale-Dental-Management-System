import {ThemeToggle} from "@/components/theme-toggle";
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
    "Explore Ale Dental clinics, dentists and appointment requests.",
  robots: { index: false, follow: false },
  icons: { icon: "/brand/ale-dental-logo.jpg" },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{__html:'try{document.documentElement.dataset.theme=localStorage.getItem("ale-theme")||(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light")}catch{}'}}/>
        <ThemeToggle/>
        <DemoSessionProvider>
          <LanguageProvider>{children}</LanguageProvider>
        </DemoSessionProvider>
      </body>
    </html>
  );
}

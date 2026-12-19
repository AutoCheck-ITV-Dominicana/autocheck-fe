import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Suspense } from "react";
import { AssistanceSlot } from "@/features/assistance/widget-slot";
import { SessionProvider } from "@/features/identity/session-context";
import { NotificationsProvider } from "@/shared/notifications/context";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "AutoCheck",
  description: "Portal de inspección técnica vehicular.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-DO" className={inter.variable}>
      <body>
        <SessionProvider>
          <NotificationsProvider>
            {children}
            <Suspense><AssistanceSlot /></Suspense>
          </NotificationsProvider>
        </SessionProvider>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { PWARegister } from "@/components/pwa-register";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Julis Leal Gestão",
  description: "Sistema de gestão empresarial — Julis Leal Fotografia",
  manifest: "/manifest.json",
  themeColor: "#2554b8",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "JL Gestão",
  },
  icons: {
    apple: "/icons/apple-touch-icon.png",
  },
  viewport: {
    width: "device-width",
    initialScale: 1,
    maximumScale: 1,
    userScalable: false,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <PWARegister />
        {children}
      </body>
    </html>
  );
}

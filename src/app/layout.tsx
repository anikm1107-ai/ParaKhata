import type { Metadata } from "next";
import "./globals.css";
import { KhataProvider } from "@/context/KhataContext";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "ParaKhata · Digital Khata for Neighbourhood Retail",
  description:
    "WhatsApp order capture, customer memory with Geniffy, dues tracking, and daily delivery lists for Kolkata para shops.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <KhataProvider>
          <AppShell>{children}</AppShell>
        </KhataProvider>
      </body>
    </html>
  );
}

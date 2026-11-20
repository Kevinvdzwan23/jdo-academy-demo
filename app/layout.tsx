import type { Metadata } from "next";
import "./globals.css";
import "./brand-overrides.css";
import "./knowledge.css";

export const metadata: Metadata = {
  title: "JDO Academy | Opleidingsadvies",
  description: "Test de JDO-klantreis: websitechat, WhatsApp-overdracht en persoonlijke opvolging in één interactief prototype.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="nl">
      <body className="antialiased">{children}</body>
    </html>
  );
}

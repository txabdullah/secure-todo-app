import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Secure Todo",
  description: "Encrypted-at-rest task manager",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className="min-h-screen bg-neutral-50 text-neutral-900 antialiased"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}

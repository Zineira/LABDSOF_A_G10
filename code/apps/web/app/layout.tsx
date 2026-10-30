import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lost&Found ISEP",
  description: "Achados e perdidos do campus do ISEP",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-PT">
      <body>{children}</body>
    </html>
  );
}

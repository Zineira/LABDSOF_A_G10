import type { Metadata } from "next";
import { JetBrains_Mono, Source_Sans_3, Source_Serif_4 } from "next/font/google";
import Link from "next/link";
import { BrandMark } from "./brand-mark";
import { NotificationsLink } from "./notifications-link";
import "./globals.css";

const serif = Source_Serif_4({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-serif",
});
const sans = Source_Sans_3({ subsets: ["latin"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "Lost&Found ISEP",
  description: "Achados e perdidos do campus do ISEP",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-PT"
      className={`${serif.variable} ${sans.variable} ${mono.variable}`}
    >
      <body>
        <header className="site-header">
          <div className="page-width site-header-inner">
            <Link href="/" className="brand">
              <BrandMark className="brand-mark" />
              Lost&amp;Found ISEP
            </Link>
            <NotificationsLink />
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}

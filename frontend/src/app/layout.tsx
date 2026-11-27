import type { Metadata } from "next";
import { Special_Elite } from "next/font/google";
import "./globals.css";

const specialElite = Special_Elite({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-special-elite",
});

export const metadata: Metadata = {
  title: "DELIZIO MANGA // Neo-Brutalist Manga Reader",
  description: "Fast, zero-lag web manga reader built with Next.js, Go, PostgreSQL, and CDN.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={specialElite.variable}>
      <body
        className={`${specialElite.className} min-h-screen bg-[#FAF7F0] text-black antialiased selection:bg-[#FFE600] selection:text-black`}
      >
        {children}
      </body>
    </html>
  );
}

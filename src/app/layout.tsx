import type { Metadata } from "next";
import { Libre_Franklin } from "next/font/google";
import "./globals.css";

const franklin = Libre_Franklin({
  variable: "--font-franklin",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
  title: "Wilton Weavers",
  description: "Wilton Weavers — made to order",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={franklin.variable}>
      <body>{children}</body>
    </html>
  );
}

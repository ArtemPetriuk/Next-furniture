import type { Metadata } from "next";
import { Nunito } from "next/font/google";
import "./globals.css";
import { Toaster } from "react-hot-toast";
import { Providers } from "@/components/shared/providers";
import { Footer } from "@/components/shared/footer";
import { ChatLauncher } from "@/components/shared/copilot/chat-launcher";
import {
  DEFAULT_OG_IMAGE,
  OPEN_GRAPH_DEFAULTS,
  SITE_DESCRIPTION,
  SITE_URL,
} from "@/lib/seo";

const nunito = Nunito({
  subsets: ["latin", "latin-ext"],
  variable: "--font-nunito",
  weight: ["400", "500", "600", "700", "800", "900"],
});

export const metadata: Metadata = {
  // Від неї будуються абсолютні адреси canonical і картинок Open Graph
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Next Furniture — sklep meblowy online",
    template: "%s | Next Furniture",
  },
  description: SITE_DESCRIPTION,
  applicationName: "Next Furniture",
  openGraph: {
    ...OPEN_GRAPH_DEFAULTS,
    title: "Next Furniture — sklep meblowy online",
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pl">
      <body className={`${nunito.className} flex min-h-screen flex-col`}>
        <Providers>
          <div className="flex-1">{children}</div>
          <Footer />
          <Toaster />
          <ChatLauncher />
        </Providers>
      </body>
    </html>
  );
}

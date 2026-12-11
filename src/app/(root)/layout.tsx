import type { Metadata } from "next";
import { AdminButton } from "@/components/shared/admin/admin-button";
import { Header } from "@/components/shared/header";
import { MobileCartButton } from "@/components/shared/mobile-cart-button";
import { MobileStickyBar } from "@/components/shared/mobile-sticky-bar";

export const metadata: Metadata = {
  title: {
    default: "Next Furniture",
    template: "%s | Next Furniture",
  },
  description: "Official Next Furniture Store",
};

export default function HomeLayout({
  children,
  modal,
}: Readonly<{
  children: React.ReactNode;
  modal: React.ReactNode;
}>) {
  return (
    <main className="min-h-screen">
      <Header />
      {children}
      <MobileStickyBar />
      <MobileCartButton />
      <AdminButton />
      {modal}
    </main>
  );
}

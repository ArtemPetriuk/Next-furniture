import { AdminButton } from "@/components/shared/admin/admin-button";
import { GlobalCartDrawer } from "@/components/shared/global-cart-drawer";
import { Header } from "@/components/shared/header";
import { MobileCartButton } from "@/components/shared/mobile-cart-button";
import { MobileStickyBar } from "@/components/shared/mobile-sticky-bar";
import { ScrollToTopButton } from "@/components/shared/scroll-to-top-button";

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
      <ScrollToTopButton />
      <GlobalCartDrawer />
      <AdminButton />
      {modal}
    </main>
  );
}

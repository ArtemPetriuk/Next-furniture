import { redirect } from "next/navigation";
import prisma from "@prisma/prisma-client";
import { getServerSession } from "next-auth";
import type { Metadata } from "next";
import { NO_INDEX } from "@/lib/seo";
import { AdminNav } from "@/components/shared/admin/admin-nav";

export const metadata: Metadata = {
  title: { default: "Panel administratora", template: "%s | Next Furniture" },
  robots: NO_INDEX,
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession();

  if (!session?.user?.email) {
    // Niezalogowany gość próbuje wejść na /admin -> wyrzucamy go na stronę logowania lub główną
    return redirect("/");
  }

  // 2. Szukamy go w bazie i sprawdzamy rolę
  const user = await prisma.user.findFirst({
    where: { email: session.user.email },
  });

  if (!user || user.role !== "ADMIN") {
    // Zwykły klient próbuje wejść na /admin -> wyrzucamy go na stronę główną
    return redirect("/");
  }

  // Бічні відступи, щоб картки адмінки не липли до країв екрана
  return (
    <div className="px-4 pb-10 sm:px-6">
      <AdminNav />
      {children}
    </div>
  );
}

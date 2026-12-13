import { getServerSession } from "next-auth/next";
import prisma from "@prisma/prisma-client";
import Link from "next/link";

export async function AdminButton() {
  // Кнопка видима лише адміністраторам
  const session = await getServerSession();

  if (!session?.user?.email) {
    return null;
  }

  const user = await prisma.user.findFirst({
    where: { email: session.user.email },
  });

  if (!user || user.role !== "ADMIN") {
    return null;
  }

  return (
    <Link
      href="/admin"
      className="fixed bottom-[88px] right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-violet-600 text-white shadow-xl shadow-violet-600/40 transition-all duration-300 hover:-translate-y-1 hover:scale-110 hover:bg-violet-700 active:scale-95"
      title="Przejdź do panelu administratora"
    >
      <span className="text-2xl font-extrabold">A</span>
    </Link>
  );
}

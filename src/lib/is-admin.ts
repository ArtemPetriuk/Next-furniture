import prisma from "@prisma/prisma-client";
import { getUserSession } from "./get-user-session";

export const NO_ACCESS = "Brak uprawnień";

/**
 * Server action можна викликати напряму POST-запитом, оминаючи сторінку
 * адмінки, тож кожна адмінська дія перевіряє роль сама, а не покладається на layout.
 * Роль беремо з бази, а не з токена: так знята роль діє одразу.
 */
export async function isAdmin(): Promise<boolean> {
  const session = await getUserSession();
  if (!session?.id) return false;

  const user = await prisma.user.findUnique({
    where: { id: Number(session.id) },
    select: { role: true },
  });
  return user?.role === "ADMIN";
}

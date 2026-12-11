"use client";

import { Header } from "@/components/shared/header";
import { ErrorView } from "@/components/shared/error-view";

// Помилки поза групою (root): оформлення замовлення, панель тощо
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="min-h-screen">
      <Header hasSearch={false} />
      <ErrorView error={error} reset={reset} />
    </main>
  );
}

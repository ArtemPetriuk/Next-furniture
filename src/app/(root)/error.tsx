"use client";

import { ErrorView } from "@/components/shared/error-view";

// Помилки сторінок магазину; хедер і кошик з layout лишаються робочими
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorView error={error} reset={reset} />;
}

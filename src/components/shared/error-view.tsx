"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusPage } from "./status-page";

interface Props {
  error: Error & { digest?: string };
  reset: () => void;
}

/** Вміст для error.tsx: пояснення, «Spróbuj ponownie» і повернення в каталог. */
export const ErrorView: React.FC<Props> = ({ error, reset }) => {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusPage
      icon={<TriangleAlert size={30} />}
      eyebrow="Coś poszło nie tak"
      title="Nie udało się wczytać strony"
      description="Wystąpił nieoczekiwany błąd po naszej stronie. Spróbuj ponownie za chwilę, a jeśli problem się powtarza, wróć do katalogu."
      actions={
        <>
          <Button
            onClick={reset}
            className="h-12 rounded-xl px-6 text-base font-bold"
          >
            <RotateCcw size={18} className="mr-2" />
            Spróbuj ponownie
          </Button>
          <Button
            asChild
            variant="secondary"
            className="h-12 rounded-xl px-6 text-base font-bold"
          >
            <Link href="/">Wróć do katalogu</Link>
          </Button>
        </>
      }
      footnote={error.digest ? `Kod błędu: ${error.digest}` : undefined}
    />
  );
};

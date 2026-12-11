"use client";

import "./globals.css";

// Остання лінія оборони: помилка в самому root layout (провайдери, чат).
// Тут немає layout, тому html/body і мінімальна розмітка без зовнішніх компонентів.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="pl">
      <body className="flex min-h-screen items-center justify-center bg-slate-100 p-6 font-sans">
        <section className="w-full max-w-md rounded-[30px] bg-white p-10 text-center shadow-lg">
          <p className="mb-2 text-sm font-bold uppercase tracking-widest text-violet-600">
            Next Furniture
          </p>
          <h1 className="mb-3 text-2xl font-extrabold text-gray-900">
            Coś poszło nie tak
          </h1>
          <p className="mb-8 text-gray-500">
            Sklep chwilowo nie działa poprawnie. Odśwież stronę za moment.
          </p>
          <button
            onClick={reset}
            className="h-12 w-full rounded-xl bg-violet-600 px-6 font-bold text-white transition-colors hover:bg-violet-700"
          >
            Spróbuj ponownie
          </button>
          {error.digest && (
            <p className="mt-6 text-xs text-gray-400">Kod błędu: {error.digest}</p>
          )}
        </section>
      </body>
    </html>
  );
}

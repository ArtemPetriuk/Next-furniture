import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusPage } from "./status-page";

export const NotFoundView = () => (
  <StatusPage
    icon={<SearchX size={30} />}
    eyebrow="Błąd 404"
    title="Nie znaleźliśmy tej strony"
    description="Ten mebel mógł zniknąć z oferty albo link jest nieprawidłowy. Zajrzyj do katalogu: na pewno znajdziesz coś wygodnego."
    actions={
      <Button asChild className="h-12 rounded-xl px-6 text-base font-bold">
        <Link href="/">
          <ArrowLeft size={18} className="mr-2" />
          Wróć do katalogu
        </Link>
      </Button>
    }
  />
);

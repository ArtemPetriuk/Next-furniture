import { Header } from "@/components/shared/header";
import { NotFoundView } from "@/components/shared/not-found-view";

// Неіснуюча адреса: рендериться поза групою (root), тому хедер додаємо тут
export default function NotFound() {
  return (
    <main className="min-h-screen">
      <Header />
      <NotFoundView />
    </main>
  );
}

import React from "react";
import Link from "next/link";
import { RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { cn } from "@/lib/utils";
import { DELIVERY_OPTIONS } from "@/lib/delivery";

interface Props {
  /** Ціна вибраного варіанту з додатками: від неї залежить безкоштовна доставка */
  itemsTotal: number;
  className?: string;
}

const courier = DELIVERY_OPTIONS.COURIER;
const freeFrom = courier.freeFrom ?? Infinity;

/** Умови покупки під кнопкою «Dodaj do koszyka» (ті самі, що в регламенті). */
export const PurchaseTerms: React.FC<Props> = ({ itemsTotal, className }) => {
  const isFree = itemsTotal >= freeFrom;

  const terms = [
    {
      icon: Truck,
      title: isFree ? "Darmowa dostawa" : `Dostawa ${courier.price}\u00a0zł`,
      text: isFree
        ? "kurierem w 2–4 dni"
        : `darmowa od ${freeFrom.toLocaleString("pl-PL")}\u00a0zł`,
      href: "/regulamin#dostawa-montaz",
    },
    {
      icon: RotateCcw,
      title: "14 dni na zwrot",
      text: "bez podania przyczyny",
      href: "/regulamin#odstapienie",
    },
    {
      icon: ShieldCheck,
      title: "2 lata na reklamację",
      text: "odpowiedź w 14 dni",
      href: "/regulamin#reklamacje",
    },
  ];

  return (
    <ul className={cn("flex flex-col", className)}>
      {terms.map(({ icon: Icon, title, text, href }) => (
        <li key={href}>
          <Link
            href={href}
            className="group flex items-center gap-2.5 rounded-lg px-1 py-1.5 text-sm text-gray-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Icon
              size={18}
              strokeWidth={1.75}
              className="shrink-0 text-primary"
              aria-hidden
            />
            <span className="group-hover:underline group-hover:decoration-gray-300 group-hover:underline-offset-4">
              <b className="font-bold text-gray-800">{title}</b>, {text}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
};

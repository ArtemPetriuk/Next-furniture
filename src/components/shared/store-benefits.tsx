import React from "react";
import { RotateCcw, ShieldCheck, Truck, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";
import { DELIVERY_OPTIONS } from "@/lib/delivery";
import { MONTAGE_PRICE } from "@/lib/order-summary";

interface Props {
  className?: string;
}

const freeFrom = DELIVERY_OPTIONS.COURIER.freeFrom ?? 0;

// Ті самі умови, що в checkout і регламенті (dostawa, zwroty, reklamacje)
const BENEFITS = [
  {
    icon: Truck,
    title: "Darmowa dostawa",
    // Нерозривний пробіл, щоб «zł» не переносилось окремо від суми
    text: `Od ${freeFrom.toLocaleString("pl-PL")}\u00a0zł, kurierem w 2–4 dni`,
  },
  {
    icon: RotateCcw,
    title: "14 dni na zwrot",
    text: "Bez podawania przyczyny",
  },
  {
    icon: Wrench,
    title: "Montaż w dniu dostawy",
    text: `Za ${MONTAGE_PRICE} zł, z wywozem opakowań`,
  },
  {
    icon: ShieldCheck,
    title: "2 lata na reklamację",
    text: "Odpowiadamy w ciągu 14 dni",
  },
];

export const StoreBenefits: React.FC<Props> = ({ className }) => {
  return (
    <ul
      className={cn(
        "grid grid-cols-1 gap-x-6 gap-y-5 rounded-3xl bg-white px-6 py-6 sm:grid-cols-2 xl:grid-cols-4 xl:gap-0 xl:divide-x xl:divide-gray-100 xl:px-0",
        className,
      )}
    >
      {BENEFITS.map(({ icon: Icon, title, text }) => (
        <li key={title} className="flex items-start gap-3 xl:px-8">
          <Icon
            size={24}
            strokeWidth={1.75}
            className="mt-0.5 shrink-0 text-primary"
            aria-hidden
          />
          <div>
            <p className="font-bold leading-snug text-gray-900">{title}</p>
            <p className="mt-0.5 text-sm text-gray-500">{text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
};

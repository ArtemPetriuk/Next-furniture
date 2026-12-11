import { cn } from "@/lib/utils";
import type { SalesBucket } from "@/lib/admin-stats";
import { formatPLN, pluralizeOrders } from "@/lib/order-summary";

/**
 * Стовпчиковий графік виручки без бібліотек: звичайні блоки з висотою у %.
 * Підказка показується на hover і на фокусі з клавіатури (Tab), тож
 * компонент лишається серверним. Ті самі цифри є в таблиці під графіком.
 */

const compactPLN = new Intl.NumberFormat("pl-PL", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/** Округлення верхньої межі осі до «гарного» числа: 1, 2, 2.5, 5 × 10ⁿ. */
const niceCeil = (value: number) => {
  if (value <= 0) return 0;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * magnitude >= value) ?? 10;
  return step * magnitude;
};

interface Props {
  series: SalesBucket[];
  granularity: "day" | "month";
}

export const SalesChart: React.FC<Props> = ({ series, granularity }) => {
  const max = niceCeil(Math.max(0, ...series.map((b) => b.revenue)));

  if (max === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-2xl bg-gray-50 text-sm text-gray-500">
        Brak sprzedaży w tym okresie
      </div>
    );
  }

  const n = series.length;
  // Підписи під кожним стовпчиком не влізуть: для днів — кожен 7-й,
  // для довгого ряду місяців — кожен 2-й; відлік від останнього (сьогодні)
  const labelEvery = granularity === "day" ? 7 : n > 12 ? 2 : 1;
  const ticks = [max, max / 2, 0];

  return (
    <div>
      <div className="relative h-56">
        {/* Сітка й підписи осі Y */}
        {ticks.map((tick, i) => (
          <div
            key={tick}
            className="absolute inset-x-0 flex h-0 items-center"
            style={{ top: `${(i / (ticks.length - 1)) * 100}%` }}
          >
            <span className="w-14 shrink-0 pr-2 text-right text-[11px] tabular-nums text-gray-400">
              {tick === 0 ? "0" : `${compactPLN.format(tick)} zł`}
            </span>
            <span
              className={cn(
                "h-px flex-1",
                tick === 0 ? "bg-gray-300" : "bg-gray-100",
              )}
            />
          </div>
        ))}

        <ol className="absolute inset-y-0 left-14 right-0 flex items-end">
          {series.map((bucket, i) => {
            const pct = (bucket.revenue / max) * 100;
            const align =
              i < n * 0.15 ? "left" : i >= n * 0.85 ? "right" : "center";

            return (
              <li
                key={bucket.key}
                tabIndex={0}
                aria-label={`${bucket.fullLabel}: ${formatPLN(bucket.revenue)}, ${pluralizeOrders(bucket.orders)}`}
                className="group relative flex h-full flex-1 items-end justify-center rounded-t-md px-px outline-none hover:bg-gray-500/5 focus-visible:bg-gray-500/5 focus-visible:ring-2 focus-visible:ring-violet-300"
              >
                {bucket.revenue > 0 && (
                  <div
                    className="w-full max-w-[28px] rounded-t bg-violet-600 transition-colors group-hover:bg-violet-500 group-focus-visible:bg-violet-500"
                    style={{ height: `${pct}%` }}
                  />
                )}

                <div
                  role="tooltip"
                  className={cn(
                    "pointer-events-none absolute z-10 hidden w-max rounded-lg bg-gray-900 px-2.5 py-1.5 text-xs shadow-lg group-hover:block group-focus-visible:block",
                    align === "left" && "left-0",
                    align === "right" && "right-0",
                    align === "center" && "left-1/2 -translate-x-1/2",
                  )}
                  style={{ bottom: `calc(${pct}% + 8px)` }}
                >
                  <div className="font-semibold tabular-nums text-white">
                    {formatPLN(bucket.revenue)}
                  </div>
                  <div className="text-gray-300">
                    {bucket.fullLabel} · {pluralizeOrders(bucket.orders)}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Підписи осі X */}
      <div className="ml-14 mt-2 flex" aria-hidden>
        {series.map((bucket, i) => {
          const show = (n - 1 - i) % labelEvery === 0;
          const isLast = i === n - 1;
          return (
            <div
              key={bucket.key}
              className={cn(
                "flex flex-1 whitespace-nowrap text-[11px] text-gray-400",
                isLast && labelEvery > 1 ? "justify-end" : "justify-center",
              )}
            >
              {show ? (
                // На вузькому екрані місяці злипаються — там лише кожен другий
                <span
                  className={cn(
                    granularity === "month" &&
                      (n - 1 - i) % (labelEvery * 2) !== 0 &&
                      "hidden sm:inline",
                  )}
                >
                  {bucket.label}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>

      <details className="mt-4 text-sm">
        <summary className="cursor-pointer select-none text-gray-500 hover:text-gray-700">
          Pokaż dane w tabeli
        </summary>
        <table className="mt-3 w-full max-w-md text-left">
          <thead className="text-xs text-gray-500">
            <tr>
              <th className="py-1 font-medium">Okres</th>
              <th className="py-1 text-right font-medium">Zamówienia</th>
              <th className="py-1 text-right font-medium">Przychód</th>
            </tr>
          </thead>
          <tbody className="tabular-nums text-gray-700">
            {series.map((bucket) => (
              <tr key={bucket.key} className="border-t border-gray-100">
                <td className="py-1">{bucket.fullLabel}</td>
                <td className="py-1 text-right">{bucket.orders}</td>
                <td className="py-1 text-right">{formatPLN(bucket.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
};

import { OrderStatus } from "@prisma/client";
import prisma from "@prisma/prisma-client";
import { parseOrderSummary } from "./order-summary";
import { LOW_STOCK_THRESHOLD } from "./stock-level";
import { PAID_STATUSES } from "./order-status-ui";

/**
 * Статистика для дашборду адміна (/admin).
 *
 * Виручка — лише з оплачених замовлень (SUCCEEDED, DELIVERED) мінус гроші,
 * повернені за повернення: PENDING ще не принесли грошей, CANCELLED уже не принесуть. Топ товарів рахується зі знімка
 * замовлення (`Order.items`), тож ціни й кількості — ті, за якими реально
 * купили, навіть якщо товар потім змінили чи видалили.
 *
 * Дні й місяці рахуємо за часом Варшави: Vercel працює в UTC, і замовлення
 * о 00:30 за польським часом інакше потрапило б у попередній день.
 */

export { LOW_STOCK_THRESHOLD };

export type StatsPeriod = "30d" | "12m" | "all";

export const STATS_PERIODS: { value: StatsPeriod; label: string }[] = [
  { value: "30d", label: "30 dni" },
  { value: "12m", label: "12 miesięcy" },
  { value: "all", label: "Cały okres" },
];

export const DEFAULT_STATS_PERIOD: StatsPeriod = "12m";

export const parseStatsPeriod = (value: unknown): StatsPeriod =>
  STATS_PERIODS.some((p) => p.value === value)
    ? (value as StatsPeriod)
    : DEFAULT_STATS_PERIOD;

/* ------------------------------------------------------------------ */
/* Дати за часом Варшави                                               */
/* ------------------------------------------------------------------ */

const TIME_ZONE = "Europe/Warsaw";

const warsawDateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** "2026-12-11" — календарний день у Варшаві. */
const toDayKey = (date: Date) => {
  const parts = warsawDateFormatter.formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
};

/** "2026-12" */
const toMonthKey = (date: Date) => toDayKey(date).slice(0, 7);

/** Ключі днів/місяців рахуємо в UTC, щоб перехід на літній час не зсував дати. */
const utcFromKey = (key: string) => {
  const [y, m, d = 1] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

const shiftDayKey = (key: string, days: number) => {
  const date = utcFromKey(key);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const shiftMonthKey = (key: string, months: number) => {
  const date = utcFromKey(key);
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString().slice(0, 7);
};

const monthsBetween = (from: string, to: string) => {
  const a = utcFromKey(from);
  const b = utcFromKey(to);
  return (
    (b.getUTCFullYear() - a.getUTCFullYear()) * 12 +
    (b.getUTCMonth() - a.getUTCMonth())
  );
};

const fmt = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("pl-PL", { timeZone: "UTC", ...options });

const shortMonth = fmt({ month: "short" });
const monthYear = fmt({ month: "long", year: "numeric" });
const shortMonthYear = fmt({ month: "short", year: "numeric" });
const dayMonth = fmt({ day: "numeric", month: "short" });
const fullDay = fmt({ day: "numeric", month: "long", year: "numeric" });

/* ------------------------------------------------------------------ */
/* Типи                                                                 */
/* ------------------------------------------------------------------ */

export type SalesBucket = {
  key: string;
  /** Підпис під стовпчиком: "gru" або "11 gru". */
  label: string;
  /** Для підказки й таблиці: "grudzień 2026" або "11 grudnia 2026". */
  fullLabel: string;
  revenue: number;
  orders: number;
};

export type KpiTotals = {
  revenue: number;
  paidOrders: number;
  avgOrderValue: number;
  unitsSold: number;
};

export type TopProduct = {
  key: string;
  /** null — товар уже видалено з каталогу. */
  productId: number | null;
  name: string;
  imageUrl: string | null;
  quantity: number;
  revenue: number;
};

export type SalesStats = {
  period: StatsPeriod;
  granularity: "day" | "month";
  /** "sty 2026 – gru 2026" */
  rangeLabel: string;
  current: KpiTotals;
  /** Попередній такий самий період; null для «Cały okres». */
  previous: KpiTotals | null;
  pendingOrders: number;
  cancelledOrders: number;
  series: SalesBucket[];
  topProducts: TopProduct[];
};

/* ------------------------------------------------------------------ */
/* Продажі за період                                                    */
/* ------------------------------------------------------------------ */

export async function getSalesStats(
  period: StatsPeriod,
  topLimit = 5,
): Promise<SalesStats> {
  const now = new Date();
  const granularity = period === "30d" ? "day" : "month";
  const toKey = granularity === "day" ? toDayKey : toMonthKey;

  // Нижня межа із запасом для запиту в БД; точний поділ — за ключами нижче
  const lowerBound =
    period === "30d"
      ? new Date(now.getTime() - 62 * 24 * 60 * 60 * 1000)
      : period === "12m"
        ? new Date(now.getTime() - 26 * 31 * 24 * 60 * 60 * 1000)
        : null;

  const orders = await prisma.order.findMany({
    where: lowerBound ? { createdAt: { gte: lowerBound } } : undefined,
    select: {
      createdAt: true,
      status: true,
      totalAmount: true,
      items: true,
      // Повернені гроші віднімаємо від виручки
      returns: { where: { status: "REFUNDED" }, select: { amount: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  const endKey = toKey(now);
  let startKey: string;
  let prevStartKey: string | null = null;

  if (period === "30d") {
    startKey = shiftDayKey(endKey, -29);
    prevStartKey = shiftDayKey(startKey, -30);
  } else if (period === "12m") {
    startKey = shiftMonthKey(endKey, -11);
    prevStartKey = shiftMonthKey(startKey, -12);
  } else {
    startKey = orders.length ? toMonthKey(orders[0].createdAt) : endKey;
  }

  // Порожні стовпчики теж потрібні: інакше «дірки» між продажами зникнуть
  const series: SalesBucket[] = [];
  if (granularity === "day") {
    for (let key = startKey; key <= endKey; key = shiftDayKey(key, 1)) {
      const date = utcFromKey(key);
      series.push({
        key,
        label: dayMonth.format(date),
        fullLabel: fullDay.format(date),
        revenue: 0,
        orders: 0,
      });
    }
  } else {
    const spansYears = startKey.slice(0, 4) !== endKey.slice(0, 4);
    for (let i = 0; i <= monthsBetween(startKey, endKey); i++) {
      const key = shiftMonthKey(startKey, i);
      const date = utcFromKey(key);
      // Якщо період охоплює кілька років, січень і перший місяць показують рік
      const withYear = spansYears && (i === 0 || key.endsWith("-01"));
      series.push({
        key,
        label: withYear ? shortMonthYear.format(date) : shortMonth.format(date),
        fullLabel: monthYear.format(date),
        revenue: 0,
        orders: 0,
      });
    }
  }
  const bucketByKey = new Map(series.map((b) => [b.key, b]));

  const current = emptyTotals();
  const previous = prevStartKey ? emptyTotals() : null;
  const statusCount: Record<OrderStatus, number> = {
    PENDING: 0,
    SUCCEEDED: 0,
    DELIVERED: 0,
    CANCELLED: 0,
  };
  const top = new Map<string, TopProduct>();

  for (const order of orders) {
    const key = toKey(order.createdAt);
    const inCurrent = key >= startKey && key <= endKey;
    const inPrevious = prevStartKey !== null && key >= prevStartKey && key < startKey;
    if (!inCurrent && !inPrevious) continue;

    if (inCurrent) statusCount[order.status]++;
    if (!PAID_STATUSES.includes(order.status)) continue;

    const summary = parseOrderSummary(order);
    const totals = inCurrent ? current : previous!;
    const refunded = order.returns.reduce((sum, r) => sum + r.amount, 0);
    const revenue = order.totalAmount - refunded;
    totals.revenue += revenue;
    totals.paidOrders += 1;
    totals.unitsSold += summary.unitsCount;

    if (!inCurrent) continue;

    const bucket = bucketByKey.get(key);
    if (bucket) {
      bucket.revenue += revenue;
      bucket.orders += 1;
    }

    for (const line of summary.lines) {
      const id = line.productId != null ? `id:${line.productId}` : `name:${line.name}`;
      const entry = top.get(id) ?? {
        key: id,
        productId: line.productId,
        name: line.name,
        imageUrl: line.imageUrl,
        quantity: 0,
        revenue: 0,
      };
      entry.quantity += line.quantity;
      entry.revenue += line.lineTotal;
      top.set(id, entry);
    }
  }

  for (const totals of [current, previous]) {
    if (totals && totals.paidOrders > 0) {
      totals.avgOrderValue = Math.round(totals.revenue / totals.paidOrders);
    }
  }

  const topProducts = Array.from(top.values())
    .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity)
    .slice(0, topLimit);

  // Актуальні назва й фото з каталогу; видалений товар лишається зі знімка
  const ids = topProducts.flatMap((p) => (p.productId != null ? [p.productId] : []));
  if (ids.length) {
    const products = await prisma.product.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, imageUrl: true },
    });
    const byId = new Map(products.map((p) => [p.id, p]));
    for (const item of topProducts) {
      const product = item.productId != null ? byId.get(item.productId) : undefined;
      if (product) {
        item.name = product.name;
        item.imageUrl = product.imageUrl || item.imageUrl;
      } else {
        item.productId = null;
      }
    }
  }

  const firstLabel = series[0]?.fullLabel ?? "";
  const lastLabel = series[series.length - 1]?.fullLabel ?? "";

  return {
    period,
    granularity,
    rangeLabel: firstLabel === lastLabel ? lastLabel : `${firstLabel} – ${lastLabel}`,
    current,
    previous,
    pendingOrders: statusCount.PENDING,
    cancelledOrders: statusCount.CANCELLED,
    series,
    topProducts,
  };
}

function emptyTotals(): KpiTotals {
  return { revenue: 0, paidOrders: 0, avgOrderValue: 0, unitsSold: 0 };
}

/* ------------------------------------------------------------------ */
/* Склад і останні замовлення (не залежать від періоду)                 */
/* ------------------------------------------------------------------ */

export async function getLowStock(limit = 8) {
  const where = { stock: { lte: LOW_STOCK_THRESHOLD } };

  const [items, total] = await Promise.all([
    prisma.productItem.findMany({
      where,
      select: {
        id: true,
        options: true,
        stock: true,
        product: { select: { id: true, name: true, imageUrl: true } },
      },
      orderBy: [{ stock: "asc" }, { product: { name: "asc" } }],
      take: limit,
    }),
    prisma.productItem.count({ where }),
  ]);

  return { items, total };
}

export async function getRecentOrders(limit = 5) {
  return prisma.order.findMany({
    select: {
      id: true,
      fullName: true,
      createdAt: true,
      status: true,
      totalAmount: true,
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

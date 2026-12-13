import Link from "next/link";
import { PAID_STATUSES } from "@/lib/order-status-ui";
import { cookies } from "next/headers";
import Stripe from "stripe";
import { Order } from "@prisma/client";
import {
  ArrowRight,
  Check,
  Clock,
  CreditCard,
  Mail,
  MapPin,
  Package,
  Phone,
  Receipt,
  ShoppingBag,
  Store,
  Truck,
  User,
  Wrench,
} from "lucide-react";
import prisma from "@prisma/prisma-client";
import { getUserSession } from "@/lib/get-user-session";
import { Container } from "@/components/shared/container";
import { cn } from "@/lib/utils";
import {
  OrderLine,
  OrderSummary,
  formatPLN,
  formatSignedPLN,
  parseOrderSummary,
  deliveryRow,
  pluralizeProducts,
} from "@/lib/order-summary";
import { deliveryFollowUp } from "@/lib/delivery";

export const metadata = {
  title: "Dziękujemy za zamówienie",
};

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string);

type Props = {
  searchParams: { orderId?: string; session_id?: string };
};

export default async function SuccessPage({ searchParams }: Props) {
  const user = await getUserSession();
  const order = await findOwnOrder(searchParams.orderId, user?.id);

  // Без замовлення (чужий/невідомий номер) — лише подяка, без персональних даних
  if (!order) {
    return (
      <Container className="py-8 sm:py-14">
        <section className="mx-auto max-w-2xl rounded-3xl bg-white px-6 py-10 text-center shadow-[0_10px_40px_-10px_rgba(0,0,0,0.08)] sm:px-12 sm:py-14">
          <SuccessMark />
          <h1 className="mt-6 text-2xl font-extrabold text-gray-900 sm:text-3xl">
            Dziękujemy za zakupy!
          </h1>
          <p className="mx-auto mt-3 max-w-md text-gray-500">
            Twoje zamówienie zostało przyjęte. Szczegóły i potwierdzenie
            płatności wysłaliśmy na Twój adres e-mail.
          </p>
          <Actions isLoggedIn={Boolean(user)} />
        </section>
      </Container>
    );
  }

  const summary = parseOrderSummary(order);
  const paid = await isOrderPaid(order, searchParams.session_id);
  const firstName = order.fullName.trim().split(/\s+/)[0];
  const followUp = deliveryFollowUp(
    summary.delivery?.method,
    summary.hasMontage,
  );

  return (
    <Container className="py-6 sm:py-12">
      {/* Привітання + статус */}
      <section className="overflow-hidden rounded-3xl bg-white shadow-[0_10px_40px_-10px_rgba(0,0,0,0.08)]">
        <div className="px-5 pb-8 pt-10 text-center sm:px-12 sm:pt-12">
          <SuccessMark pending={!paid} />

          <p className="mt-6 text-sm font-bold uppercase tracking-[0.2em] text-primary">
            Zamówienie #{order.id}
          </p>
          <h1 className="mt-2 text-2xl font-extrabold text-gray-900 sm:text-4xl">
            Dziękujemy, {firstName}!
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-gray-500 sm:text-lg">
            {paid
              ? "Płatność przyjęta — już przygotowujemy Twoje meble do wysyłki."
              : "Zamówienie przyjęte. Czekamy jeszcze na potwierdzenie płatności od operatora."}
          </p>

          <p className="mx-auto mt-5 inline-flex max-w-full items-center gap-2 rounded-2xl bg-gray-50 px-4 py-2 text-left text-sm text-gray-600 sm:rounded-full">
            <Mail size={16} className="shrink-0 text-gray-400" />
            <span className="min-w-0 break-words">
              Potwierdzenie wysłaliśmy na{" "}
              <b className="block text-gray-800 [overflow-wrap:anywhere] sm:inline">
                {order.email}
              </b>
            </span>
          </p>
        </div>

        <ProgressSteps
          paid={paid}
          lastLabel={followUp.stepLabel}
          pickup={summary.delivery?.method === "PICKUP"}
        />
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        {/* Товари */}
        <section className="overflow-hidden rounded-3xl bg-white shadow-sm">
          <header className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-4 sm:px-6">
            <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900">
              <ShoppingBag size={20} className="text-gray-400" />
              Twoje meble
            </h2>
            <span className="text-sm font-medium text-gray-500">
              {pluralizeProducts(summary.unitsCount)}
            </span>
          </header>

          <ul className="divide-y divide-gray-100 px-5 sm:px-6">
            {summary.lines.map((line) => (
              <LineRow key={line.key} line={line} />
            ))}
            {summary.charges
              .filter((c) => c.code === "MONTAGE")
              .map((charge, i) => (
                <li
                  key={`montage-${i}`}
                  className="flex items-center gap-4 py-4"
                >
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-violet-50 text-violet-600 sm:h-20 sm:w-20">
                    <Wrench size={26} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-gray-800">{charge.name}</p>
                    <p className="text-sm text-gray-500">
                      Profesjonalny montaż u Ciebie w domu
                    </p>
                  </div>
                  <p className="shrink-0 font-semibold tabular-nums text-gray-800">
                    {formatPLN(charge.amount)}
                  </p>
                </li>
              ))}
          </ul>
        </section>

        <aside className="space-y-6">
          <Totals summary={summary} paid={paid} />
          <Delivery order={order} followUp={followUp} />
        </aside>
      </div>

      <Actions isLoggedIn={Boolean(user)} />
    </Container>
  );
}

/* ------------------------------------------------------------------ */
/* Дані                                                                 */
/* ------------------------------------------------------------------ */

/**
 * Замовлення показуємо лише його власнику: залогованому користувачу, який
 * його оформив, або гостю з тим самим токеном кошика (cookie лишається після оплати).
 */
async function findOwnOrder(
  rawId: string | undefined,
  userId: string | undefined,
) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) return null;

  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) return null;

  const cartToken = cookies().get("cartToken")?.value;
  const isOwner =
    (userId != null && order.userId === Number(userId)) ||
    (cartToken != null && order.token === cartToken);

  return isOwner ? order : null;
}

/**
 * Вебхук Stripe може дійти на кілька секунд пізніше за редірект, тож статус
 * у базі ще PENDING. Тоді питаємо саму сесію Stripe, чи вона оплачена.
 */
async function isOrderPaid(order: Order, sessionId: string | undefined) {
  if (PAID_STATUSES.includes(order.status)) return true;
  if (!sessionId?.startsWith("cs_")) return false;

  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    return (
      session.metadata?.order_id === String(order.id) &&
      session.payment_status === "paid"
    );
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* UI                                                                   */
/* ------------------------------------------------------------------ */

const SuccessMark = ({ pending = false }: { pending?: boolean }) => (
  <div className="relative mx-auto flex h-20 w-20 items-center justify-center sm:h-24 sm:w-24">
    <span
      className={cn(
        "absolute inset-0 animate-ping rounded-full opacity-30 [animation-iteration-count:2]",
        pending ? "bg-amber-300" : "bg-emerald-300",
      )}
    />
    <span
      className={cn(
        "relative flex h-full w-full items-center justify-center rounded-full text-white shadow-lg duration-500 animate-in zoom-in-50",
        pending
          ? "bg-amber-400 shadow-amber-200"
          : "bg-emerald-500 shadow-emerald-200",
      )}
    >
      {pending ? (
        <Clock className="h-10 w-10 sm:h-12 sm:w-12" strokeWidth={2.5} />
      ) : (
        <Check className="h-10 w-10 sm:h-12 sm:w-12" strokeWidth={3} />
      )}
    </span>
  </div>
);

const ProgressSteps = ({
  paid,
  lastLabel,
  pickup,
}: {
  paid: boolean;
  lastLabel: string;
  pickup: boolean;
}) => {
  const steps = [
    { label: "Przyjęte", icon: Receipt, state: "done" },
    { label: "Opłacone", icon: CreditCard, state: paid ? "done" : "current" },
    { label: "Kompletowanie", icon: Package, state: paid ? "current" : "todo" },
    { label: lastLabel, icon: pickup ? Store : Truck, state: "todo" },
  ] as const;

  return (
    <ol className="grid grid-cols-4 border-t border-gray-100 bg-gray-50/60 px-2 py-6 sm:px-10">
      {steps.map(({ label, icon: Icon, state }, i) => (
        <li
          key={label}
          className="relative flex flex-col items-center gap-2 text-center"
        >
          {/* Лінія від попереднього кружка до цього: лежить позаду іконок
              і не доходить до них на 8px з кожного боку (20px — радіус кружка) */}
          {i > 0 && (
            <span
              aria-hidden
              className={cn(
                "absolute left-[calc(-50%+28px)] right-[calc(50%+28px)] top-5 z-0 h-1 -translate-y-1/2 rounded-full",
                state === "todo" ? "bg-gray-200" : "bg-emerald-400",
              )}
            />
          )}
          <span
            className={cn(
              "relative z-10 flex h-10 w-10 items-center justify-center rounded-full shadow-sm transition-colors",
              state === "done" &&
                "bg-emerald-500 text-white shadow-emerald-200",
              state === "current" &&
                "bg-primary text-white shadow-md shadow-violet-300",
              state === "todo" && "bg-gray-200 text-gray-400",
            )}
          >
            {state === "done" ? (
              <Check size={18} strokeWidth={3} />
            ) : (
              <Icon size={18} />
            )}
          </span>
          <span
            className={cn(
              "text-[11px] font-semibold leading-tight sm:text-sm",
              state === "todo" ? "text-gray-400" : "text-gray-800",
            )}
          >
            {label}
          </span>
        </li>
      ))}
    </ol>
  );
};

const LineRow = ({ line }: { line: OrderLine }) => (
  <li className="flex items-center gap-4 py-4">
    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-[#F4F1EE] sm:h-20 sm:w-20">
      {line.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={line.imageUrl}
          alt={line.name}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-gray-300">
          <Package size={26} />
        </div>
      )}
    </div>

    <div className="min-w-0 flex-1">
      {line.productId ? (
        <Link
          href={`/product/${line.productId}`}
          className="line-clamp-2 font-bold text-gray-800 hover:text-primary"
        >
          {line.name}
        </Link>
      ) : (
        <p className="line-clamp-2 font-bold text-gray-800">{line.name}</p>
      )}
      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-gray-500">
        {line.variant ?? "Standard"}
        {line.color && (
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-3 w-3 rounded-full border border-gray-200"
              style={{ backgroundColor: line.color.hex }}
            />
            {line.color.name}
          </span>
        )}
      </p>
      {line.additions.length > 0 && (
        <p className="mt-1 text-xs text-gray-400">
          + {line.additions.map((a) => a.name).join(", ")}
        </p>
      )}
    </div>

    <div className="shrink-0 text-right">
      <p className="font-bold tabular-nums text-gray-900">
        {formatPLN(line.lineTotal)}
      </p>
      {line.quantity > 1 && (
        <p className="mt-0.5 text-xs tabular-nums text-gray-500">
          {line.quantity} × {formatPLN(line.unitPrice)}
        </p>
      )}
    </div>
  </li>
);

function DeliveryTotalRow({ summary }: { summary: OrderSummary }) {
  const row = deliveryRow(summary);
  return (
    <div className="flex justify-between text-gray-600">
      <dt>{row.label}</dt>
      <dd
        className={cn(
          "tabular-nums",
          row.free && "font-semibold text-emerald-600",
        )}
      >
        {row.value}
      </dd>
    </div>
  );
}

const Totals = ({
  summary,
  paid,
}: {
  summary: OrderSummary;
  paid: boolean;
}) => (
  <section className="rounded-3xl bg-white p-6 shadow-sm">
    <h2 className="mb-4 text-lg font-bold text-gray-900">Podsumowanie</h2>
    <dl className="space-y-2.5 text-sm">
      <div className="flex justify-between text-gray-600">
        <dt>Produkty ({summary.unitsCount} szt.)</dt>
        <dd className="tabular-nums">{formatPLN(summary.itemsSubtotal)}</dd>
      </div>
      {summary.charges.map((charge, i) => (
        <div key={i} className="flex justify-between text-gray-600">
          <dt>{charge.name}</dt>
          <dd className="tabular-nums">{formatSignedPLN(charge.amount)}</dd>
        </div>
      ))}
      <DeliveryTotalRow summary={summary} />
      <div className="flex items-end justify-between border-t border-dashed border-gray-200 pt-4">
        <dt className="font-semibold text-gray-900">
          {paid ? "Zapłacono" : "Do zapłaty"}
        </dt>
        <dd className="text-2xl font-extrabold tabular-nums text-gray-900">
          {formatPLN(summary.total)}
        </dd>
      </div>
    </dl>
    <p
      className={cn(
        "mt-4 flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold",
        paid ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700",
      )}
    >
      {paid ? <Check size={16} strokeWidth={3} /> : <Clock size={16} />}
      {paid ? "Płatność przyjęta" : "Oczekuje na potwierdzenie płatności"}
    </p>
  </section>
);

const Delivery = ({
  order,
  followUp,
}: {
  order: Order;
  followUp: ReturnType<typeof deliveryFollowUp>;
}) => (
  <section className="rounded-3xl bg-white p-6 shadow-sm">
    <h2 className="mb-4 text-lg font-bold text-gray-900">
      {followUp.addressTitle}
    </h2>
    <ul className="space-y-3 text-sm text-gray-600">
      <DeliveryRow icon={User}>{order.fullName}</DeliveryRow>
      <DeliveryRow icon={MapPin}>{order.address}</DeliveryRow>
      <DeliveryRow icon={Phone}>{order.phone}</DeliveryRow>
      <DeliveryRow icon={Mail}>{order.email}</DeliveryRow>
    </ul>
    {order.comment && (
      <p className="mt-4 rounded-xl bg-gray-50 px-3 py-2 text-sm italic text-gray-500">
        „{order.comment}”
      </p>
    )}
    <p className="mt-4 border-t border-gray-100 pt-4 text-xs leading-relaxed text-gray-500">
      {followUp.contactNote}
    </p>
  </section>
);

const DeliveryRow = ({
  icon: Icon,
  children,
}: React.PropsWithChildren<{ icon: React.ElementType }>) => (
  <li className="flex items-start gap-3">
    <Icon size={18} className="mt-0.5 shrink-0 text-gray-400" />
    <span className="min-w-0 break-words">{children}</span>
  </li>
);

const Actions = ({ isLoggedIn }: { isLoggedIn: boolean }) => (
  <div className="mt-8 flex flex-col-reverse justify-center gap-3 sm:flex-row">
    <Link
      href="/"
      className="inline-flex h-12 items-center justify-center rounded-xl border border-gray-200 bg-white px-6 font-bold text-gray-700 transition-colors hover:bg-gray-50"
    >
      Kontynuuj zakupy
    </Link>
    {isLoggedIn && (
      <Link
        href="/profile"
        className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gray-900 px-6 font-bold text-white shadow-lg transition-colors hover:bg-gray-800"
      >
        Moje zamówienia
        <ArrowRight size={18} />
      </Link>
    )}
  </div>
);

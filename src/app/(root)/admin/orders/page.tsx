import prisma from "@prisma/prisma-client";
import { Wrench } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusSelect } from "@/components/shared/admin/status-select";
import {
  formatPLN,
  formatSignedPLN,
  parseOrderSummary,
  pluralizeProducts,
} from "@/lib/order-summary";

// Wyłączamy cache, aby zawsze widzieć najnowsze zamówienia
export const dynamic = "force-dynamic";

export const metadata = { title: "Zamówienia" };

export default async function OrdersPage() {
  const orders = await prisma.order.findMany({
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="rounded-3xl border border-gray-100 bg-white p-4 shadow-md sm:p-8">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="text-3xl font-bold text-gray-800">📋 Zamówienia</h1>
        <span className="text-sm text-gray-500">
          Łącznie: <b className="text-gray-800">{orders.length}</b>
        </span>
      </div>

      {orders.length > 0 ? (
        <Table>
          <TableHeader className="bg-gray-50">
            <TableRow>
              <TableHead className="w-[110px] rounded-l-xl">Zamówienie</TableHead>
              <TableHead className="w-[220px]">Klient</TableHead>
              <TableHead className="min-w-[380px]">Pozycje</TableHead>
              <TableHead className="w-[200px]">Rozliczenie</TableHead>
              <TableHead className="rounded-r-xl">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.map((order) => {
              const summary = parseOrderSummary(order);
              const createdAt = new Date(order.createdAt);

              return (
                <TableRow
                  key={order.id}
                  className="align-top transition-colors hover:bg-gray-50/50"
                >
                  {/* ID + data */}
                  <TableCell>
                    <div className="font-bold text-gray-800">#{order.id}</div>
                    <div className="mt-1 text-xs text-gray-500">
                      {createdAt.toLocaleDateString("pl-PL")}
                      <br />
                      {createdAt.toLocaleTimeString("pl-PL", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </TableCell>

                  {/* Klient + kontakt + adres */}
                  <TableCell>
                    <div className="flex flex-col gap-0.5 text-sm">
                      <span className="font-semibold text-gray-900">
                        {order.fullName}
                      </span>
                      <span className="break-all text-gray-500">{order.email}</span>
                      <span className="text-gray-700">📞 {order.phone}</span>
                      <span className="text-gray-500">🏠 {order.address}</span>
                      {order.comment && (
                        <span className="mt-1 rounded-lg bg-amber-50 px-2 py-1 text-xs text-amber-800">
                          💬 {order.comment}
                        </span>
                      )}
                    </div>
                  </TableCell>

                  {/* Pozycje zamówienia */}
                  <TableCell>
                    {summary.lines.length === 0 ? (
                      <span className="text-sm text-red-500">
                        Brak danych o produktach
                      </span>
                    ) : (
                      <ul className="flex flex-col gap-3 text-sm">
                        {summary.lines.map((line) => (
                          <li
                            key={line.key}
                            className="border-b border-gray-100 pb-3 last:border-0 last:pb-0"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <span className="font-medium text-gray-900">
                                {line.name}
                              </span>
                              <span className="shrink-0 font-semibold tabular-nums text-gray-900">
                                {formatPLN(line.lineTotal)}
                              </span>
                            </div>

                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-gray-500">
                              <span>
                                Wariant:{" "}
                                <b className="font-medium text-gray-700">
                                  {line.variant ?? "Standard"}
                                </b>
                              </span>
                              {line.color && (
                                <span className="flex items-center gap-1">
                                  Kolor:
                                  <span
                                    className="inline-block h-2.5 w-2.5 rounded-full border border-gray-300"
                                    style={{ backgroundColor: line.color.hex }}
                                  />
                                  <b className="font-medium text-gray-700">
                                    {line.color.name}
                                  </b>
                                </span>
                              )}
                            </div>

                            <div className="mt-1 text-xs tabular-nums text-gray-500">
                              <span className="font-semibold text-violet-600">
                                {line.quantity} szt.
                              </span>{" "}
                              × {formatPLN(line.unitPrice)}
                              {line.additions.length > 0 && (
                                <span className="text-gray-400">
                                  {" "}
                                  ({formatPLN(line.basePrice)} + dodatki)
                                </span>
                              )}
                            </div>

                            {line.additions.length > 0 && (
                              <ul className="mt-1 space-y-0.5 border-l-2 border-violet-100 pl-2 text-xs text-gray-500">
                                {line.additions.map((a, i) => (
                                  <li key={i} className="flex justify-between gap-3">
                                    <span>+ {a.name}</span>
                                    <span className="shrink-0 tabular-nums">
                                      {formatSignedPLN(a.price)} / szt.
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}

                    {summary.hasMontage && (
                      <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-violet-50 px-2 py-1 text-xs font-medium text-violet-700">
                        <Wrench size={12} /> Zamówiono montaż
                      </div>
                    )}
                  </TableCell>

                  {/* Rozliczenie */}
                  <TableCell>
                    <dl className="space-y-1 text-xs tabular-nums text-gray-500">
                      <div className="flex justify-between gap-3">
                        <dt>{pluralizeProducts(summary.unitsCount)}</dt>
                        <dd>{formatPLN(summary.itemsSubtotal)}</dd>
                      </div>
                      {summary.charges.map((charge, i) => (
                        <div
                          key={i}
                          className="flex justify-between gap-3"
                          title={
                            charge.inferred
                              ? "Wyliczono z różnicy między sumą zamówienia a pozycjami (starsze zamówienie)"
                              : undefined
                          }
                        >
                          <dt>
                            {charge.name}
                            {charge.inferred && (
                              <span className="text-gray-400">*</span>
                            )}
                          </dt>
                          <dd>{formatSignedPLN(charge.amount)}</dd>
                        </div>
                      ))}
                      <div className="flex justify-between gap-3 border-t border-gray-200 pt-1 text-sm">
                        <dt className="font-semibold text-gray-800">Razem</dt>
                        <dd className="font-bold text-violet-700">
                          {formatPLN(summary.total)}
                        </dd>
                      </div>
                    </dl>
                  </TableCell>

                  <TableCell>
                    <StatusSelect id={order.id} currentStatus={order.status} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      ) : (
        <div className="py-20 text-center text-gray-400">
          Brak zamówień. Kiedy klient złoży zamówienie, pojawi się ono tutaj.
        </div>
      )}
    </div>
  );
}

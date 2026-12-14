// node run.cjs <repo> <label> <baseUrl> <repeats> <outfile> [ids]
const path = require("path"),
  fs = require("fs");
const [, , REPO, LABEL, BASE, REP, OUT, IDS] = process.argv;
const { chromium } = require(path.join(REPO, "node_modules/@playwright/test"));
const { PrismaClient } = require(
  path.join(REPO, "node_modules/@prisma/client"),
);
let prompts = require("./prompts.cjs");
if (IDS) prompts = prompts.filter((p) => IDS.split(",").includes(p.id));
// Потік подій приходить без charset, і Playwright читає його як windows-1252. Повертаємо UTF-8
// (таблиця вручну: TextDecoder('windows-1252') у Node 20 насправді декодує latin1).
const map = new Map();
for (let b = 0; b < 256; b++) map.set(String.fromCharCode(b), b);
const hi = {
  0x80: 0x20ac,
  0x82: 0x201a,
  0x83: 0x0192,
  0x84: 0x201e,
  0x85: 0x2026,
  0x86: 0x2020,
  0x87: 0x2021,
  0x88: 0x02c6,
  0x89: 0x2030,
  0x8a: 0x0160,
  0x8b: 0x2039,
  0x8c: 0x0152,
  0x8e: 0x017d,
  0x91: 0x2018,
  0x92: 0x2019,
  0x93: 0x201c,
  0x94: 0x201d,
  0x95: 0x2022,
  0x96: 0x2013,
  0x97: 0x2014,
  0x98: 0x02dc,
  0x99: 0x2122,
  0x9a: 0x0161,
  0x9b: 0x203a,
  0x9c: 0x0153,
  0x9e: 0x017e,
  0x9f: 0x0178,
};
for (const [b, c] of Object.entries(hi)) map.set(String.fromCharCode(c), +b);
const toUtf8 = (s) => {
  const b = [];
  for (const ch of s) {
    if (!map.has(ch)) return s;
    b.push(map.get(ch));
  }
  return Buffer.from(b).toString("utf8");
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const parse = (x) => {
  try {
    return JSON.parse(x);
  } catch {
    return x;
  }
};
(async () => {
  const db = new PrismaClient();
  const products = await db.product.findMany({
    include: { items: true, colors: true, additionally: true },
  });
  await db.$disconnect();
  const variant = new Map();
  for (const p of products)
    for (const i of p.items) variant.set(i.id, { p, i });
  const done = fs.existsSync(OUT)
    ? fs
        .readFileSync(OUT, "utf8")
        .trim()
        .split("\n")
        .filter(Boolean)
        .map(JSON.parse)
    : [];
  const browser = await chromium.launch();
  let n = 0;
  for (let rep = 1; rep <= +REP; rep++)
    for (const q of prompts) {
      if (done.some((d) => d.id === q.id && d.rep === rep && !d.error))
        continue;
      n++;
      const ctx = await browser.newContext({
        locale: "pl-PL",
        viewport: { width: 1440, height: 900 },
        extraHTTPHeaders: { "x-real-ip": `10.0.${rep}.${n % 250}` },
      });
      const page = await ctx.newPage();
      // Кошик у пам'яті: спільну базу не чіпаємо
      let cart = (q.cart || []).map((c, k) => ({ id: 900 + k, ...c }));
      let nextId = 1000;
      const view = () => {
        const items = cart.map((c) => {
          const { p, i } = variant.get(c.productItemId);
          return {
            id: c.id,
            quantity: c.quantity,
            productItem: {
              ...i,
              product: {
                id: p.id,
                name: p.name,
                imageUrl: p.imageUrl,
                slug: p.slug,
              },
            },
            additionally: p.additionally.filter((a) =>
              c.additionally.includes(a.id),
            ),
            colors: p.colors.filter((x) => x.id === c.colorId),
          };
        });
        return {
          id: 1,
          items,
          totalAmount: items.reduce(
            (s, x) =>
              s +
              (x.productItem.price +
                x.additionally.reduce((a, b) => a + b.price, 0)) *
                x.quantity,
            0,
          ),
        };
      };
      await page.route(/\/api\/cart(\/\d+)?(\?.*)?$/, async (route) => {
        const rq = route.request(),
          m = rq.method(),
          id = Number((rq.url().match(/cart\/(\d+)/) || [])[1]);
        if (m === "POST") {
          const b = rq.postDataJSON();
          const add = b.additionally || [];
          const v = variant.get(b.productItemId);
          if (!v)
            return route.fulfill({
              status: 404,
              json: { message: "Nie znaleziono wariantu produktu" },
            });
          const same = cart.find(
            (c) =>
              c.productItemId === b.productItemId &&
              (c.colorId ?? null) === (b.colorId ?? null) &&
              [...c.additionally].sort().join() === [...add].sort().join(),
          );
          if (same) same.quantity++;
          else
            cart.push({
              id: nextId++,
              productItemId: b.productItemId,
              colorId: b.colorId,
              additionally: add,
              quantity: 1,
            });
        }
        if (m === "PATCH")
          cart.find((c) => c.id === id).quantity = rq.postDataJSON().quantity;
        if (m === "DELETE") cart = cart.filter((c) => c.id !== id);
        return route.fulfill({ json: view() });
      });
      const res = {
        version: LABEL,
        id: q.id,
        rep,
        steps: q.steps,
        answers: [],
        tools: [],
        runs: 0,
        ms: [],
      };
      const runs = [];
      let inflight = 0,
        lastEnd = 0;
      page.on("request", (rq) => {
        if (!rq.url().includes("/api/copilotkit") || rq.method() !== "POST")
          return;
        const b = parse(rq.postData() || "");
        if (b?.method !== "agent/run") return;
        inflight++;
        rq._run = b;
      });
      const finish = async (rq) => {
        if (!rq._run) return;
        const r = { req: rq._run, text: "", tools: {}, err: null };
        try {
          const body = toUtf8(
            (await (await rq.response()).body()).toString("utf8"),
          );
          for (const l of body.split("\n"))
            if (l.startsWith("data:")) {
              const e = parse(l.slice(5).trim());
              if (/TEXT_MESSAGE_(CONTENT|CHUNK)/.test(e.type))
                r.text += e.delta || "";
              if (
                e.type === "TOOL_CALL_START" ||
                (e.type === "TOOL_CALL_CHUNK" && e.toolCallName)
              )
                r.tools[e.toolCallId] = {
                  id: e.toolCallId,
                  name: e.toolCallName,
                  args: "",
                };
              if (
                (e.type === "TOOL_CALL_ARGS" || e.type === "TOOL_CALL_CHUNK") &&
                r.tools[e.toolCallId]
              )
                r.tools[e.toolCallId].args += e.delta || "";
              if (e.type === "RUN_ERROR") r.err = e.message || "RUN_ERROR";
            }
        } catch (x) {
          r.err = String(x);
        }
        runs.push(r);
        inflight--;
        lastEnd = Date.now();
      };
      page.on("requestfinished", finish);
      page.on("requestfailed", finish);
      try {
        await page.goto(BASE + "/faq", { waitUntil: "load" });
        await page
          .getByRole("button", { name: "Otwórz czat z doradcą AI" })
          .click();
        const box = page.locator(".copilotKitInput textarea");
        // Закрите вікно лише прозоре, і для Playwright поле в ньому вже "видиме"
        await page
          .locator(".copilotKitWindow.open")
          .waitFor({ timeout: 40000 });
        await sleep(700);
        for (const step of q.steps) {
          const from = runs.length,
            t0 = Date.now();
          await box.fill(step);
          await box.press("Enter");
          for (;;) {
            await sleep(150);
            if (Date.now() - t0 > 90000) throw Error("timeout");
            if (inflight || runs.length === from) continue;
            const l = runs[runs.length - 1];
            if (l.err) throw Error("run: " + l.err);
            const wait = Object.keys(l.tools).length ? 20000 : 800; // після виклику інструмента буде ще один запуск
            if (Date.now() - lastEnd > wait) break;
          }
          res.ms.push(lastEnd - t0);
          res.answers.push(
            runs
              .slice(from)
              .map((r) => r.text)
              .filter(Boolean)
              .join("\n"),
          );
        }
        const results = new Map();
        for (const r of runs)
          for (const m of r.req.body?.messages || [])
            if (m.role === "tool") results.set(m.toolCallId, m.content);
        for (const r of runs)
          for (const t of Object.values(r.tools))
            res.tools.push({
              name: t.name,
              args: parse(t.args || "{}"),
              result: parse(results.get(t.id) ?? "null"),
            });
        res.runs = runs.length;
        res.cart = cart;
        res.historyRoles = runs.at(-1)?.req.body?.messages?.map((m) => m.role);
        res.pass = !!q.check(res);
      } catch (x) {
        res.error = String(x).slice(0, 300);
      }
      fs.appendFileSync(OUT, JSON.stringify(res) + "\n");
      console.log(
        LABEL,
        rep,
        q.id,
        res.error ? "ERROR " + res.error : res.pass ? "PASS" : "fail",
        res.ms.join("+"),
        res.tools.map((t) => t.name).join(","),
        "|",
        (res.answers || []).at(-1)?.replace(/\s+/g, " ").slice(0, 170),
      );
      await ctx.close();
    }
  await browser.close();
})();

import { expect, test, type Page } from "@playwright/test";

/** Ціна з тексту на кшталт "3499 zł" або "12 499 zł" */
const toNumber = (text: string | null) =>
  Number((text ?? "").replace(/[^\d]/g, ""));

/** Відкриває товар, який є на складі (перша картка з активною кнопкою). */
async function openProductInStock(page: Page) {
  await page.goto("/");
  const hrefs = await page
    .locator("a[href^='/product/']:not([href$='/wybierz'])")
    .evaluateAll((links) =>
      Array.from(new Set(links.map((a) => a.getAttribute("href")!))),
    );

  for (const href of hrefs.slice(0, 6)) {
    await page.goto(href);
    const add = page.getByRole("button", { name: /^Dodaj do koszyka/ });
    if (await add.isEnabled({ timeout: 20_000 }).catch(() => false)) {
      return {
        name: await page.getByRole("heading", { level: 1 }).innerText(),
        add,
      };
    }
  }
  throw new Error("Nie znaleziono produktu dostępnego w magazynie");
}

// Кошик гостя лежить у спільній базі — прибираємо його навіть після падіння тесту
test.afterEach(async ({ page }) => {
  const res = await page.request.get("/api/cart");
  if (!res.ok()) return;
  const { items = [] } = await res.json();
  for (const item of items) {
    await page.request.delete(`/api/cart/${item.id}`);
  }
});

test("dodanie do koszyka zostawia na stronie produktu i otwiera koszyk", async ({ page }) => {
  const { name, add } = await openProductInStock(page);
  const productUrl = page.url();

  await add.click();

  const drawer = page.getByRole("dialog");
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("heading", { name: "W koszyku: 1 produkt" })).toBeVisible();
  await expect(drawer.getByText(name, { exact: true })).toBeVisible();
  expect(page.url()).toBe(productUrl);

  // Usunięcie z koszyka działa z klawiatury i z myszki (to prawdziwy przycisk)
  await drawer.getByRole("button", { name: `Usuń z koszyka: ${name}` }).click();
  await expect(drawer.getByText("Koszyk jest pusty")).toBeVisible();
});

test("checkout liczy dostawę według wybranej metody", async ({ page }) => {
  const { name, add } = await openProductInStock(page);
  await add.click();

  const drawer = page.getByRole("dialog");
  await drawer.getByRole("button", { name: /Złożyć zamówienie/ }).click();
  await expect(page).toHaveURL(/\/checkout$/);
  await expect(page.getByText(name).first()).toBeVisible();

  const itemsValue = page.getByText("Wartość mebli:").locator("xpath=following-sibling::span");
  const total = page.getByText("Razem do zapłaty:").locator("xpath=following-sibling::span");
  await expect(itemsValue).toHaveText(/\d+ zł/);
  const items = toNumber(await itemsValue.innerText());

  await page.getByRole("radio", { name: /Dostawa z wniesieniem/ }).check({ force: true });
  await expect(page.getByText("+199 zł").first()).toBeVisible();
  await expect(total).toHaveText(`${items + 199} zł`);

  await page.getByRole("radio", { name: /Odbiór osobisty/ }).check({ force: true });
  await expect(page.getByText("Gratis").first()).toBeVisible();
  await expect(total).toHaveText(`${items} zł`);

  // Kurier: 99 zł albo gratis od 2000 zł
  await page.getByRole("radio", { name: /Dostawa kurierem/ }).check({ force: true });
  await expect(total).toHaveText(`${items + (items >= 2000 ? 0 : 99)} zł`);

  await page
    .getByRole("button", { name: `Usuń z koszyka: ${name}` })
    .filter({ visible: true })
    .click();
  await expect(page.getByText("Twój koszyk jest pusty")).toBeVisible();
});

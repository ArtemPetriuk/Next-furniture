import { expect, test } from "@playwright/test";

test.describe("katalog", () => {
  test("strona główna prowadzi do karty produktu", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Meble do Twojego domu" }),
    ).toBeVisible();

    // Karta produktu ma zdjęcie; „Dodaj” prowadzi do /wybierz, więc je pomijamy
    const firstCard = page
      .locator("a[href^='/product/']:not([href$='/wybierz'])")
      .filter({ has: page.locator("img"), visible: true })
      .first();
    await firstCard.click();

    await expect(page).toHaveURL(/\/product\/\d+$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(
      page
        .getByRole("navigation", { name: "Ścieżka nawigacji" })
        .getByRole("link", { name: "Strona główna" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^(Dodaj do koszyka|Brak w magazynie)/ }),
    ).toBeVisible();
  });

  test("wyszukiwarka pokazuje wyniki i pusty stan", async ({ page }) => {
    await page.goto("/");
    const search = page.getByPlaceholder("Szukaj...").first();
    await search.fill("sofa");
    await search.press("Enter");

    await expect(page).toHaveURL(/[?&]q=sofa/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Wyniki dla „sofa”" }),
    ).toBeVisible();
    await expect(
      page
        .locator("a[href^='/product/']:not([href$='/wybierz'])")
        .filter({ has: page.locator("img"), visible: true })
        .first(),
    ).toBeVisible();

    await page.goto("/?q=zzqqxxnieistnieje");
    await expect(
      page.getByText("Nie znaleziono produktów spełniających kryteria"),
    ).toBeVisible();
  });

  test("nieistniejący produkt pokazuje stronę 404", async ({ page }) => {
    await page.goto("/product/abc");
    await expect(page.getByText("Nie znaleźliśmy tej strony")).toBeVisible();
    await page.getByRole("link", { name: "Wróć do katalogu" }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});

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

  test("kategorie na telefonie przewijają do sekcji, nie filtrują", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "pasek kategorii jest tylko na telefonie");
    await page.goto("/");
    const sections = page.locator("h2").filter({
      hasText: /^(Sofy|Stoły|Szafy|Łóżka|Krzesła)$/,
    });
    await expect(sections).toHaveCount(5);

    // Pasek jest jeden: przyklejony u góry, pojawia się po przewinięciu
    const tabs = page
      .getByRole("navigation", { name: "Kategorie" })
      .filter({ visible: true });
    await expect(tabs).toHaveCount(0);
    await page.mouse.wheel(0, 800);
    await expect(tabs).toHaveCount(1);
    for (const name of ["Szafy", "Sofy", "Krzesła"]) {
      const tab = tabs.getByRole("link", { name, exact: true });
      await tab.click();
      await expect(tab).toHaveAttribute("aria-current", "true");

      // Nagłówek sekcji zatrzymuje się tuż pod przyklejonym paskiem
      const heading = page.getByRole("heading", { level: 2, name, exact: true });
      await expect
        .poll(async () => (await heading.boundingBox())?.y ?? -1)
        .toBeGreaterThan(90);
      await expect
        .poll(async () => (await heading.boundingBox())?.y ?? 999)
        .toBeLessThan(150);
    }

    await expect(page).toHaveURL(/\/$/);
    await expect(sections).toHaveCount(5);
  });

  test("nieistniejący produkt pokazuje stronę 404", async ({ page }) => {
    await page.goto("/product/abc");
    await expect(page.getByText("Nie znaleźliśmy tej strony")).toBeVisible();
    await page.getByRole("link", { name: "Wróć do katalogu" }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});

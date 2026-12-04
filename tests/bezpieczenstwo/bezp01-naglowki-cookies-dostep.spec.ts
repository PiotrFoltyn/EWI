import { ADRES_ZARZADZANIA, ZarzadzaniePage } from '../../src/pages/zarzadzanie.page';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import { expect, test } from '../../src/fixtures';

/**
 * BEZP_01 – kontrole pasywne (obserwacja, bez tworzenia danych na dev): nagłówki bezpieczeństwa odpowiedzi,
 * flagi cookies sesji oraz brak dostępu Użytkownika podstawowego do panelu administracyjnego przez bezpośredni URL.
 * Prototyp dla skilla `analiza-bezpieczenstwa` (checklista: E1, B1, A1). Role bez konta na dev są pomijane w fixme.
 * Nieudana asercja = potencjalne znalezisko do opisania w raporcie (BZ-NN), nie błąd testu.
 */

// Rola pliku: Administrator (P-38); sprawdzaną rolę otwiera `dashboardRoli`.
test.use({ rola: Rola.Administrator });

test.describe(
  'BEZP_01 – kontrole pasywne (nagłówki, cookies, dostęp przez URL)',
  { tag: [TAGI.bezpieczenstwo.obszar, TAGI.bezpieczenstwo.pasywny, TAGI.warstwa.e2e] },
  () => {
    test(
      'BZ-E1 Odpowiedź dokumentu ma nagłówki bezpieczeństwa',
      {
        tag: ['@BZ-E1', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny],
        annotation: {
          type: 'znalezisko',
          description:
            'BZ-E1 (otwarte): odpowiedź dokumentu nie ma HSTS, CSP, ochrony przed ramkami ani Referrer-Policy (stan dev 04.12.2026). `test.fail` – test stanie się czerwony po dodaniu nagłówków (sygnał do zdjęcia oznaczenia).',
        },
      },
      async ({ page }) => {
        test.fail();

        // Act
        const odpowiedz = await page.goto('./');

        // Assert
        expect(odpowiedz, 'brak odpowiedzi dla dokumentu').not.toBeNull();
        const naglowki = odpowiedz!.headers();
        const csp = naglowki['content-security-policy'] ?? naglowki['content-security-policy-report-only'];
        const maOchroneRamek = Boolean(naglowki['x-frame-options']) || (csp ?? '').includes('frame-ancestors');
        // Soft – zebrane naraz, każdy brak to osobne znalezisko w raporcie.
        expect.soft(naglowki['strict-transport-security'], 'Strict-Transport-Security (HSTS)').toBeTruthy();
        expect.soft(naglowki['x-content-type-options'], 'X-Content-Type-Options').toBe('nosniff');
        expect.soft(csp, 'Content-Security-Policy').toBeTruthy();
        expect.soft(maOchroneRamek, 'X-Frame-Options / CSP frame-ancestors (clickjacking)').toBe(true);
        expect.soft(naglowki['referrer-policy'], 'Referrer-Policy').toBeTruthy();
      },
    );

    test(
      'BZ-B1 Cookies sesji mają flagi Secure i HttpOnly',
      {
        tag: ['@BZ-B1', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny],
        annotation: {
          type: 'znalezisko',
          description:
            'BZ-B1 (otwarte): cookies OutSystems `osVisit` / `osVisitor` bez flagi Secure (stan dev 04.12.2026). `test.fail` – test stanie się czerwony po ustawieniu flag (sygnał do zdjęcia oznaczenia).',
        },
      },
      async ({ page }) => {
        test.fail();

        // Arrange
        await page.goto('./');

        // Act
        const cookies = await page.context().cookies();

        // Assert – wartości cookies nie są odczytywane ani logowane, tylko ich atrybuty.
        expect(cookies.length, 'brak cookies po zalogowaniu').toBeGreaterThan(0);
        for (const cookie of cookies) {
          expect.soft(cookie.secure, `cookie „${cookie.name}” bez flagi Secure`).toBe(true);
          // Cookie z SameSite=None musi mieć Secure (powyżej); żadne cookie nie powinno zostawać bez SameSite.
          expect.soft(cookie.sameSite, `cookie „${cookie.name}” bez atrybutu SameSite`).toBeTruthy();
        }
        // Co najmniej jedno cookie uwierzytelniające (OutSystems `nr2…`) powinno być niedostępne dla skryptu (HttpOnly).
        const cookieUwierzytelniajace = cookies.filter((cookie) => /^nr\d/i.test(cookie.name));
        expect(cookieUwierzytelniajace.length, 'nie znaleziono cookie uwierzytelniającego OutSystems').toBeGreaterThan(
          0,
        );
        for (const cookie of cookieUwierzytelniajace) {
          expect.soft(cookie.httpOnly, `cookie uwierzytelniające „${cookie.name}” bez flagi HttpOnly`).toBe(true);
        }
      },
    );

    test(
      'BZ-A1 Użytkownik podstawowy nie otworzy panelu „Zarządzanie” przez URL',
      { tag: ['@BZ-A1', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny] },
      async ({ dashboardRoli }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);

        // Act
        await uzytkownik.page.goto(ADRES_ZARZADZANIA);

        // Assert – oczekiwane: ekran braku uprawnień OutSystems, bez zakładek administracyjnych.
        const zarzadzanie = new ZarzadzaniePage(uzytkownik.page);
        await expect(uzytkownik.komunikatBrakuUprawnien).toBeVisible();
        await expect(zarzadzanie.zakladkaSlowniki).toHaveCount(0);
        await expect(zarzadzanie.zakladkaImport).toHaveCount(0);
      },
    );
  },
);

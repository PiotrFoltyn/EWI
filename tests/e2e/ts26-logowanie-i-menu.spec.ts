import * as ts26Dane from '../../src/data/json/ts26-logowanie-i-menu.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs26 } from '../../src/data/types/uprawnienia.types';
import { expect, test } from '../../src/fixtures';
import { DashboardPage } from '../../src/pages/dashboard.page';
import { LoginPage } from '../../src/pages/login.page';

const dane: DaneTs26 = ts26Dane;

// Rola pliku: Administrator; Użytkownik podstawowy – `dashboardRoli`, wylogowanie – `dashboardOdrebnejSesji`.
test.use({ rola: Rola.Administrator });

const LOGOWANIE_EKRANEM = {
  type: 'założenie',
  description:
    'P-36 (SSO) – na dev logowanie przez ekran logowania OutSystems (`LoginPage`, konta z .env). „Imię i nazwisko” w nagłówku = login konta (dev 23.11.2026: „EWI_Admin Administrator (BRS)”).',
};

test.describe(
  'TS_26 – Logowanie do EWI i menu zależne od roli',
  { tag: ['@TS_26', '@BR-ADM-01', '@KO-4.1', '@KO-4.2', '@KO-4.4', '@KO-4.6'] },
  () => {
    test(
      'TC-188 Logowanie użytkownika z rolą podstawową',
      {
        tag: [
          '@TC-188',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.smoke,
          TAGI.kwalifikacja.regresja,
        ],
        annotation: [
          LOGOWANIE_EKRANEM,
          {
            type: 'założenie',
            description:
              'Zakładka „Dashboard” to w menu „Lista zadań” (tytuł strony „Dashboard”). Nazwa roli w nagłówku Użytkownika podstawowego niezweryfikowana – sprawdzany fragment „Użytkownik podstawowy”.',
          },
        ],
      },
      async ({ dashboardRoli }) => {
        // Arrange
        // Zalogowanie zapewnia fixture (sesja Użytkownika podstawowego).

        // Act
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);

        // Assert
        await expect(uzytkownik.page).toHaveTitle('Dashboard');
        const login = await uzytkownik.zalogowanyLogin();
        await expect(uzytkownik.menu.pasekUzytkownika).toContainText(login);
        await expect(uzytkownik.menu.pasekUzytkownika).toContainText(dane.rolaUzytkownika);
        await expect(uzytkownik.menu.wyloguj).toBeVisible();
        await expect(uzytkownik.menu.pozycje).toHaveText(dane.pozycjeMenuUzytkownika);
      },
    );

    test(
      'TC-189 Menu administratora zawiera funkcje administracyjne',
      {
        tag: [
          '@TC-189',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.smoke,
          TAGI.kwalifikacja.regresja,
        ],
        annotation: {
          type: 'założenie',
          description:
            'Dev 23.11.2026: „Słowniki” i „Import jednostek” to zakładki panelu „Zarządzanie”, nie osobne pozycje menu – sprawdzane po otwarciu „Zarządzanie”.',
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        // Dashboard Administratora otwiera fixture.

        // Act
        await dashboardPage.otworzListeZadan();

        // Assert
        await expect(dashboardPage.menu.pozycje).toHaveText(dane.pozycjeMenuAdministratora);
        await expect(dashboardPage.menu.pasekUzytkownika).toContainText(dane.rolaAdministratora);
        const zarzadzanie = await dashboardPage.otworzZarzadzanie();
        await expect(zarzadzanie.zakladkaSlowniki).toHaveText(dane.zakladkiZarzadzania[0] ?? '');
        await expect(zarzadzanie.zakladkaImport).toHaveText(dane.zakladkiZarzadzania[1] ?? '');
      },
    );

    test(
      'TC-190 Brak dostępu dla osoby spoza grup AD EWI',
      { tag: ['@TC-190', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ page }) => {
        test.fixme(true, 'Brak konta domenowego spoza grup AD EWI na dev (SSO – P-36).');

        // Arrange
        // TODO [ZAŁOŻENIE]: sesja konta bez roli (np. Rola.BezRoli w .env) – po udostępnieniu konta.
        const strona = new DashboardPage(page);

        // Act
        await page.goto('./');

        // Assert
        await expect(strona.komunikatBrakuUprawnien).toBeVisible();
        await expect(strona.menu.rejestrJednostek).toHaveCount(0);
      },
    );

    test(
      'TC-191 Wylogowanie kończy sesję',
      {
        tag: ['@TC-191', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          LOGOWANIE_EKRANEM,
          {
            type: 'założenie',
            description:
              'Wylogowanie w odrębnej sesji (`dashboardOdrebnejSesji`) – nie unieważnia sesji współdzielonej przez worker. Po „Wstecz” oczekiwany ekran logowania zamiast danych Rejestru.',
          },
        ],
      },
      async ({ dashboardOdrebnejSesji }) => {
        // Arrange
        const uzytkownik = await dashboardOdrebnejSesji(Rola.UzytkownikPodstawowy);
        const rejestr = await uzytkownik.otworzRejestrJednostek();

        // Act
        await rejestr.menu.wylogujSie();
        await rejestr.page.goBack();

        // Assert
        await expect(new LoginPage(rejestr.page).przyciskZaloguj).toBeVisible();
        await expect(rejestr.tabela.wiersze).toHaveCount(0);
        await expect(rejestr.menu.wyloguj).toHaveCount(0);
      },
    );

    test(
      'TC-192 Odebranie grupy AD odbiera dostęp',
      { tag: ['@TC-192', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e] },
      async ({ dashboardRoli }) => {
        test.fixme(
          true,
          'Wymaga usunięcia konta z grupy AD „Zgłaszający KOC/SJO/Pion” po stronie PKO (PO-28) – poza zasięgiem testu.',
        );

        // Arrange
        // TODO [ZAŁOŻENIE]: konto po odebraniu grupy AD (sesja logowana od nowa).
        const zglaszajacy = await dashboardRoli(Rola.ZglaszajacyKocSjoPion);

        // Act
        await zglaszajacy.goto();

        // Assert
        await expect(zglaszajacy.przyciskNowegoZgloszeniaTypu('KOC')).toHaveCount(0);
      },
    );

    test(
      'TC-193 Użytkownik w dwóch grupach AD',
      { tag: ['@TC-193', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e] },
      async ({ dashboardRoli }) => {
        test.fixme(true, 'Nieaktualny (18.11, P-37): jeden użytkownik ma jedną rolę – przypadku nie wykonywać.');

        // Arrange
        const zglaszajacy = await dashboardRoli(Rola.ZglaszajacyKocSjoPion);

        // Act
        await zglaszajacy.goto();

        // Assert
        await expect(zglaszajacy.przyciskNowegoZgloszeniaTypu('KOC')).toBeVisible();
      },
    );
  },
);

import { znajdzKonto } from '../../src/config/konta';
import { BRAK_KONTA_AKCEPTUJACEGO, BRAK_KONTA_KOC } from '../../src/data/blokady';
import * as ts27Dane from '../../src/data/json/ts27-macierz-uprawnien.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs27 } from '../../src/data/types/uprawnienia.types';
import { expect, test } from '../../src/fixtures';
import { przejmij, zlozUtworzenieJt, zlozZmiane } from '../../src/flows/obieg-zgloszenia.flow';
import { KolumnaKolejki } from '../../src/pages/dashboard.page';
import { PodgladZgloszeniaPage, StatusZgloszenia } from '../../src/pages/podglad-zgloszenia.page';
import { ZgloszeniePage } from '../../src/pages/zgloszenie.page';

const dane: DaneTs27 = ts27Dane;

// Rola pliku: Administrator; pozostałe role – `dashboardRoli` (role bez konta na dev: fixme do czasu uzupełnienia .env).
test.use({ rola: Rola.Administrator });

// Testy po kolei: zgłoszenia blokują jednostki (TC-200), a TC-201 dokłada zgłoszenie do wspólnej kolejki.
test.describe.configure({ mode: 'default', timeout: 240_000 });

test.describe(
  'TS_27 – Macierz uprawnień – kafelki zgłoszeń i funkcje obsługi wg roli',
  { tag: ['@TS_27', '@BR-ADM-01', '@KO-4.2', '@KO-4.3', '@KO-4.6'] },
  () => {
    test(
      'TC-194 Kafelki zgłoszeń roli Użytkownik podstawowy',
      {
        tag: [
          '@TC-194',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.smoke,
          TAGI.kwalifikacja.regresja,
        ],
        annotation: {
          type: 'założenie',
          description:
            'Od 20.11.2026 (P-70) Użytkownik podstawowy zaczyna zgłoszenie przyciskiem „+ Nowe zgłoszenie” (JT), Administrator – kafelkiem „Nowe zgłoszenie – jednostka techniczna +”. Kafelki innych typów: „Nowe zgłoszenie – <typ>” ([ZAŁOŻENIE]).',
        },
      },
      async ({ dashboardRoli }) => {
        // Arrange
        // Sesję Użytkownika podstawowego zapewnia fixture.

        // Act
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);

        // Assert
        await expect(uzytkownik.przyciskNoweZgloszenieJt.or(uzytkownik.przyciskNoweZgloszenie)).toBeVisible();
        for (const typ of [...dane.typyKocSjoPion, dane.typOddzial]) {
          await expect(uzytkownik.przyciskNowegoZgloszeniaTypu(typ), `kafelek „${typ}”`).toHaveCount(0);
        }
      },
    );

    test(
      'TC-195 Kafelki zgłoszeń roli Zgłaszający KOC/SJO/Pion',
      {
        tag: [
          '@TC-195',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.smoke,
          TAGI.kwalifikacja.regresja,
        ],
      },
      async ({ dashboardRoli }) => {
        test.fixme(!znajdzKonto(Rola.ZglaszajacyKocSjoPion), BRAK_KONTA_KOC);

        // Arrange
        // Sesję roli zapewnia fixture.

        // Act
        const zglaszajacy = await dashboardRoli(Rola.ZglaszajacyKocSjoPion);

        // Assert
        for (const typ of dane.typyKocSjoPion) {
          await expect(zglaszajacy.przyciskNowegoZgloszeniaTypu(typ), `kafelek „${typ}”`).toBeVisible();
        }
        await expect(zglaszajacy.przyciskNoweZgloszenieJt.or(zglaszajacy.przyciskNoweZgloszenie)).toBeVisible();
        await expect(zglaszajacy.przyciskNowegoZgloszeniaTypu(dane.typOddzial)).toHaveCount(0);
      },
    );

    test(
      'TC-196 Dashboard roli Akceptujący koszty',
      {
        tag: ['@TC-196', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: {
          type: 'założenie',
          description: 'Sekcja „Zgłoszenia otwarte” i nazwy kolumn z [FIG] – niezweryfikowane na dev.',
        },
      },
      async ({ dashboardRoli }) => {
        test.fixme(!znajdzKonto(Rola.AkceptujacyKoszty), BRAK_KONTA_AKCEPTUJACEGO);

        // Arrange
        // Sesję roli zapewnia fixture.

        // Act
        const akceptujacy = await dashboardRoli(Rola.AkceptujacyKoszty);

        // Assert
        await expect(akceptujacy.tytulSekcji(dane.tytulZgloszenOtwartych)).toBeVisible();
        const sekcja = akceptujacy.sekcja(dane.tytulZgloszenOtwartych);
        for (const kolumna of dane.kolumnyZgloszenOtwartych) {
          await expect(sekcja.getByRole('columnheader', { name: new RegExp(`^${kolumna}`) })).toBeVisible();
        }
        await expect(akceptujacy.przyciskNoweZgloszenieJt.or(akceptujacy.przyciskNoweZgloszenie)).toBeVisible();
        for (const typ of dane.typyKocSjoPion) {
          await expect(akceptujacy.przyciskNowegoZgloszeniaTypu(typ), `kafelek „${typ}”`).toHaveCount(0);
        }
      },
    );

    test(
      'TC-197 Zgłaszający KOC/SJO/Pion nie otworzy formularza oddziału przez URL',
      {
        tag: ['@TC-197', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: {
          type: 'założenie',
          description:
            'Adres formularza oddziału z parametrami jak formularz z karty jednostki ([ZAŁOŻENIE] – kodu typu „ODD” nie potwierdzono). Brak uprawnień = ekran OutSystems `InvalidPermissions` (P-04, jak TS_09 / TC-46).',
        },
      },
      async ({ dashboardRoli }) => {
        test.fixme(!znajdzKonto(Rola.ZglaszajacyKocSjoPion), BRAK_KONTA_KOC);

        // Arrange
        const zglaszajacy = await dashboardRoli(Rola.ZglaszajacyKocSjoPion);

        // Act
        await zglaszajacy.page.goto(dane.adresFormularzaOddzialu);

        // Assert
        await expect(zglaszajacy.komunikatBrakuUprawnien).toBeVisible();
        await expect(new ZgloszeniePage(zglaszajacy.page).przyciskWyslij).toHaveCount(0);
      },
    );

    test(
      'TC-198 Zgłaszający nie wykona akceptacji kosztów',
      {
        tag: ['@TC-198', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: {
          type: 'założenie',
          description:
            'Zgłoszenie w „Akceptacji kosztów” = utworzenie JT kosztowej przez Użytkownika podstawowego (TS_28 / TC-203). Takiego zgłoszenia nie da się wycofać – zostaje na dev.',
        },
      },
      async ({ dashboardRoli, zgloszeniaDoZamkniecia }) => {
        test.fixme(!znajdzKonto(Rola.ZglaszajacyKocSjoPion), BRAK_KONTA_KOC);

        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const { adres } = await zlozUtworzenieJt(
          uzytkownik,
          dane.nowaJednostka,
          zgloszeniaDoZamkniecia,
          'TC-198',
          true,
        );
        const zglaszajacy = await dashboardRoli(Rola.ZglaszajacyKocSjoPion);

        // Act
        await zglaszajacy.page.goto(adres);

        // Assert
        const podglad = new PodgladZgloszeniaPage(zglaszajacy.page);
        await expect(podglad.naglowekDanych.or(podglad.komunikatBrakuUprawnien)).toBeVisible();
        for (const akcja of dane.akcjeAkceptacjiKosztow) {
          await expect(podglad.przyciskiAkcji.filter({ hasText: akcja }), `akcja „${akcja}”`).toHaveCount(0);
        }
        const widokZglaszajacego = await uzytkownik.otworzZgloszenie(adres);
        await expect(widokZglaszajacego.status(StatusZgloszenia.AkceptacjaKosztow)).toBeVisible();
      },
    );

    test(
      'TC-199 Akceptujący koszty nie ma dostępu do kolejki administratora',
      {
        tag: ['@TC-199', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: {
          type: 'założenie',
          description:
            'Kolejka „Zgłoszenia do obsługi” nie ma osobnego adresu – to sekcja dashboardu (jak TS_18 / TC-129). Sprawdzany brak sekcji, wyszukiwarki i kafelków zgłoszeń na dashboardzie roli.',
        },
      },
      async ({ dashboardRoli }) => {
        test.fixme(!znajdzKonto(Rola.AkceptujacyKoszty), BRAK_KONTA_AKCEPTUJACEGO);

        // Arrange
        const akceptujacy = await dashboardRoli(Rola.AkceptujacyKoszty);

        // Act
        await akceptujacy.goto();

        // Assert
        await expect(akceptujacy.menu.rejestrJednostek).toBeVisible();
        await expect(akceptujacy.tytulSekcji('Zgłoszenia do obsługi')).toHaveCount(0);
        await expect(akceptujacy.wyszukiwarkaZgloszen).toHaveCount(0);
      },
    );

    test(
      'TC-200 Użytkownik podstawowy nie otworzy ekranu weryfikacji zgłoszenia',
      {
        tag: ['@TC-200', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: {
          type: 'założenie',
          description:
            'Zgłoszenie „innego użytkownika” składa i przejmuje Administrator (ekran weryfikacji = podgląd zgłoszenia „W realizacji”). Akceptowalny wynik: ekran braku uprawnień albo podgląd bez akcji administratora – wtedy brak decyzji. Sprzątanie: Administrator zwraca i wycofuje swoje zgłoszenie.',
        },
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const { adres } = await zlozZmiane(
          dashboardPage,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-200',
          dane.dniDoZmiany,
        );
        await przejmij(dashboardPage, adres);
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);

        // Act
        await uzytkownik.page.goto(adres);

        // Assert
        const podglad = new PodgladZgloszeniaPage(uzytkownik.page);
        // Ekran wczytany (dane albo brak uprawnień) – dopiero wtedy brak akcji coś znaczy.
        await expect(podglad.naglowekDanych.or(podglad.komunikatBrakuUprawnien)).toBeVisible();
        await expect(podglad.akcjeDecyzji).toHaveCount(0);
        await expect(podglad.przyciskPrzejmij).toHaveCount(0);
      },
    );

    test(
      'TC-201 Administrator zgłasza jednostkę techniczną',
      {
        tag: ['@TC-201', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: [
          {
            type: 'założenie',
            description:
              'Utworzenie JT niekosztowej (nazwy z datą i godziną, obszar i adres z .json). Sprzątanie: Administrator wycofuje własne zgłoszenie (`zgloszeniaDoWycofania`).',
          },
          {
            type: 'założenie',
            description:
              'P-38 (zmiana 25.11.2026): na potrzeby testów Administrator może wszystko – uwaga arkusza „administrator nie składa zgłoszeń KOC/SJO/Pion” nie jest sprawdzana. Zgłoszenia KOC/SJO/Pion Administratora: TS_14, TS_16 (defekt).',
          },
        ],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        // Kafelek „Nowe zgłoszenie – jednostka techniczna +” otwiera `zlozUtworzenieJt`.

        // Act
        const { adres, nazwaPelna } = await zlozUtworzenieJt(
          dashboardPage,
          dane.nowaJednostka,
          zgloszeniaDoWycofania,
          'TC-201',
          false,
        );

        // Assert
        const podglad = await dashboardPage.otworzZgloszenie(adres);
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await dashboardPage.goto();
        await dashboardPage.poWczytaniuKolejek();
        await dashboardPage.wyszukajWKolejce(nazwaPelna);
        const wiersz = dashboardPage.wierszKolejki(nazwaPelna);
        await expect(wiersz).toHaveCount(1);
        await expect(dashboardPage.komorkaKolejki(wiersz, KolumnaKolejki.Status)).toHaveText(
          StatusZgloszenia.Zarejestrowane,
        );
        await expect(wiersz.getByRole('link', { name: 'Przejmij', exact: true })).toBeVisible();
      },
    );
  },
);

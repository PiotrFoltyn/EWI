import { znajdzKonto } from '../../src/config/konta';
import {
  BRAK_FILTRA_JT_KOSZTOWEJ,
  BRAK_KONTA_AKCEPTUJACEGO,
  BRAK_KONTA_KOC,
  DEFEKT_ADMINISTRATOR_AKCEPTACJA_KOSZTOW,
  JEDNO_KONTO_AKCEPTUJACEGO,
} from '../../src/data/blokady';
import * as ts32Dane from '../../src/data/json/ts32-akceptacja-kosztow.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs32 } from '../../src/data/types/parametryzacja.types';
import { expect, test } from '../../src/fixtures';
import { type ZlozoneUtworzenie, zlozLikwidacje, zlozUtworzenieJt } from '../../src/flows/obieg-zgloszenia.flow';
import type { DashboardPage } from '../../src/pages/dashboard.page';
import { StatusZgloszenia } from '../../src/pages/podglad-zgloszenia.page';

const dane: DaneTs32 = ts32Dane;

// Rola pliku: Administrator (kolejka). Zgłaszający i akceptujący – też Administrator (P-38), osobne konteksty
// `dashboardRoli(Rola.Administrator)`. TC-229 (drugi akceptujący) i TC-232 (widoczność dla roli) sprawdzają uprawnienia.
test.use({ rola: Rola.Administrator });

test.describe.configure({ mode: 'default', timeout: 240_000 });

const ZALOZENIE_AKCEPTUJACEGO = {
  type: 'założenie',
  description:
    'Ekran i akcje akceptującego koszty z [FIG] („Zgłoszenia otwarte”, „Pobierz do obsługi”, „Akceptuj koszty”, „Odrzuć”, okno „Zaakceptować koszty?”) – niezweryfikowane na dev. P-38: zgłasza i akceptuje Administrator; dev 25.11.2026 – Administrator nie ma decyzji kosztowej (defekt, fixme).',
};

/** Zgłoszenie utworzenia JT kosztowej czekające na akceptację kosztów. */
interface ZgloszenieWAkceptacji extends ZlozoneUtworzenie {
  uzytkownik: DashboardPage;
  akceptujacy: DashboardPage;
}

/**
 * Administrator (jako zgłaszający) składa utworzenie JT kosztowej (status „Akceptacja kosztów”); otwiera dashboard
 * akceptującego (Administrator, osobny kontekst – P-38).
 * @param dashboardRoli - fixture otwierający dashboard innej roli
 * @param doSprzatania - lista zgłoszeń do sprzątania
 * @param idPrzypadku - identyfikator przypadku
 * @returns zgłoszenie i dashboardy zgłaszającego oraz akceptującego
 */
async function zgloszenieWAkceptacji(
  dashboardRoli: (rola: Rola) => Promise<DashboardPage>,
  doSprzatania: string[],
  idPrzypadku: string,
): Promise<ZgloszenieWAkceptacji> {
  const uzytkownik = await dashboardRoli(Rola.Administrator);
  const zlozone = await zlozUtworzenieJt(uzytkownik, dane.nowaJednostka, doSprzatania, idPrzypadku, true);
  const akceptujacy = await dashboardRoli(Rola.Administrator);
  return { ...zlozone, uzytkownik, akceptujacy };
}

test.describe(
  'TS_32 – Akceptacja kosztów przy utworzeniu jednostki technicznej',
  { tag: ['@TS_32', '@BR-ZGL-05', '@PO-06', '@KO-2', '@KO-3.1'] },
  () => {
    test(
      'TC-226 Pobranie zgłoszenia do obsługi przez akceptującego',
      {
        tag: ['@TC-226', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: ZALOZENIE_AKCEPTUJACEGO,
      },
      async ({ dashboardRoli, zgloszeniaDoZamkniecia }) => {
        test.fixme(true, DEFEKT_ADMINISTRATOR_AKCEPTACJA_KOSZTOW);

        // Arrange
        const { adres, nazwaPelna, uzasadnienieKosztow, akceptujacy } = await zgloszenieWAkceptacji(
          dashboardRoli,
          zgloszeniaDoZamkniecia,
          'TC-226',
        );
        const loginAkceptujacego = await akceptujacy.zalogowanyLogin();
        const podglad = await akceptujacy.otworzZgloszenie(adres);

        // Act
        await podglad.pobierzDoObslugi();

        // Assert
        await expect(podglad.daneZgloszenia).toContainText(uzasadnienieKosztow);
        await akceptujacy.goto();
        await expect(akceptujacy.wierszZgloszeniaOtwartego(nazwaPelna)).toContainText(loginAkceptujacego);
      },
    );

    test(
      'TC-227 Akceptacja kosztów zgłoszenia utworzenia JT',
      {
        tag: [
          '@TC-227',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.smoke,
          TAGI.kwalifikacja.regresja,
        ],
        annotation: [
          ZALOZENIE_AKCEPTUJACEGO,
          {
            type: 'założenie',
            description:
              'Kto i kiedy zaakceptował koszty – wpis historii „Akceptacja kosztów → Zarejestrowane” z loginem akceptującego (jak TS_19 / TC-135).',
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        test.fixme(true, DEFEKT_ADMINISTRATOR_AKCEPTACJA_KOSZTOW);

        // Arrange
        const { adres, nazwaPelna, akceptujacy } = await zgloszenieWAkceptacji(
          dashboardRoli,
          zgloszeniaDoZamkniecia,
          'TC-227',
        );
        const loginAkceptujacego = await akceptujacy.zalogowanyLogin();
        const podglad = await akceptujacy.otworzZgloszenie(adres);
        await podglad.pobierzDoObslugi();

        // Act
        await podglad.akceptujKoszty();

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await dashboardPage.goto();
        await dashboardPage.poWczytaniuKolejek();
        await dashboardPage.wyszukajWKolejce(nazwaPelna);
        const wiersz = dashboardPage.wierszKolejki(nazwaPelna);
        await expect(wiersz).toHaveCount(1);
        await expect(wiersz.getByRole('link', { name: 'Przejmij', exact: true })).toBeVisible();
        const widokAdministratora = await dashboardPage.otworzZgloszenie(adres);
        await expect(
          widokAdministratora
            .wierszeHistorii(StatusZgloszenia.AkceptacjaKosztow)
            .filter({ hasText: loginAkceptujacego }),
        ).not.toHaveCount(0);
      },
    );

    test(
      'TC-228 Odrzucenie kosztów zgłoszenia utworzenia JT',
      {
        tag: ['@TC-228', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: ZALOZENIE_AKCEPTUJACEGO,
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        test.fixme(true, DEFEKT_ADMINISTRATOR_AKCEPTACJA_KOSZTOW);

        // Arrange
        const { adres, nazwaPelna, uzytkownik, akceptujacy } = await zgloszenieWAkceptacji(
          dashboardRoli,
          zgloszeniaDoZamkniecia,
          'TC-228',
        );
        const podglad = await akceptujacy.otworzZgloszenie(adres);
        await podglad.pobierzDoObslugi();

        // Act
        await podglad.odrzucKoszty(dane.komentarzOdrzucenia);

        // Assert
        await expect(podglad.status(StatusZgloszenia.Odrzucone)).toBeVisible();
        await dashboardPage.goto();
        await dashboardPage.poWczytaniuKolejek();
        await dashboardPage.wyszukajWKolejce(nazwaPelna);
        await expect(dashboardPage.wierszeKolejki.filter({ hasNotText: nazwaPelna })).toHaveCount(0);
        await expect(dashboardPage.wierszKolejki(nazwaPelna)).toHaveCount(0);
        const widokZglaszajacego = await uzytkownik.otworzZgloszenie(adres);
        await expect(widokZglaszajacego.daneZgloszenia).toContainText(dane.komentarzOdrzucenia);
      },
    );

    test(
      'TC-229 Zgłoszenie pobrane przez innego akceptującego',
      { tag: ['@TC-229', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, '@P-23'] },
      async ({ dashboardRoli, zgloszeniaDoZamkniecia }) => {
        test.fixme(true, JEDNO_KONTO_AKCEPTUJACEGO);

        // Arrange
        // TODO [ZAŁOŻENIE]: drugie konto „Akceptujący koszty” (osobna rola w .env) – pobiera pierwsze konto.
        const { adres, akceptujacy } = await zgloszenieWAkceptacji(dashboardRoli, zgloszeniaDoZamkniecia, 'TC-229');
        await (await akceptujacy.otworzZgloszenie(adres)).pobierzDoObslugi();
        const drugiAkceptujacy = await dashboardRoli(Rola.AkceptujacyKoszty);

        // Act
        const podglad = await drugiAkceptujacy.otworzZgloszenie(adres);

        // Assert
        await expect(podglad.przyciskPobierzDoObslugi).toHaveCount(0);
        await expect(podglad.przyciskAkceptujKoszty).toHaveCount(0);
        await expect(podglad.przyciskOdrzuc).toHaveCount(0);
      },
    );

    test(
      'TC-230 Decyzja akceptującego jest nieodwracalna',
      {
        tag: ['@TC-230', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e],
        annotation: ZALOZENIE_AKCEPTUJACEGO,
      },
      async ({ dashboardRoli, zgloszeniaDoZamkniecia }) => {
        test.fixme(true, DEFEKT_ADMINISTRATOR_AKCEPTACJA_KOSZTOW);

        // Arrange
        const { adres, akceptujacy } = await zgloszenieWAkceptacji(dashboardRoli, zgloszeniaDoZamkniecia, 'TC-230');
        const podglad = await akceptujacy.otworzZgloszenie(adres);
        await podglad.pobierzDoObslugi();
        await podglad.akceptujKoszty();

        // Act
        const poDecyzji = await podglad.otworzPonownie();

        // Assert
        await expect(poDecyzji.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await expect(poDecyzji.przyciskAkceptujKoszty).toHaveCount(0);
        await expect(poDecyzji.przyciskOdrzuc).toHaveCount(0);
        await expect(poDecyzji.kontrolkiEdycji).toHaveCount(0);
      },
    );

    test(
      'TC-231 Likwidacja JT kosztowej bez akceptacji kosztów',
      {
        tag: ['@TC-231', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          {
            type: 'założenie',
            description:
              'JT kosztowa = pierwsza aktywna JT z rodzajem MPK „W” bez otwartego zgłoszenia (filtr Rejestru). Brak na dashboardzie akceptującego niesprawdzany (Administrator nie ma decyzji kosztowej) – sprawdzane pominięcie statusu „Akceptacja kosztów” w historii.',
          },
          {
            type: 'blokada',
            description:
              'Dev 25.11.2026: filtr Rejestru „Rodzaj MPK” nie ma kodu „W” – opcje to nazwy słownika (np. „bankomaty wewnętrzne”, „CAK - j. wirtualna”). Potrzebny inny sposób doboru JT kosztowej (np. stałe MPK znanej JT z ewidencją kosztów). Test pominięty (fixme).',
          },
        ],
      },
      async ({ dashboardRoli, zgloszeniaDoZamkniecia }) => {
        test.fixme(true, BRAK_FILTRA_JT_KOSZTOWEJ);

        // Arrange
        const uzytkownik = await dashboardRoli(Rola.Administrator);

        // Act
        const { adres } = await zlozLikwidacje(
          uzytkownik,
          dane.filtryJtKosztowej,
          zgloszeniaDoZamkniecia,
          'TC-231',
          dane.dniDoLikwidacji,
        );

        // Assert
        const podglad = await uzytkownik.otworzZgloszenie(adres);
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await expect(podglad.wpisyHistorii).toHaveCount(1);
        await expect(podglad.wierszeHistorii(dane.statusAkceptacjiKosztow)).toHaveCount(0);
      },
    );

    test(
      'TC-232 Akceptujący nie widzi zgłoszeń KOC, SJO i Pion',
      { tag: ['@TC-232', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e] },
      async ({ dashboardRoli }) => {
        test.fixme(
          !znajdzKonto(Rola.AkceptujacyKoszty) || !znajdzKonto(Rola.ZglaszajacyKocSjoPion),
          `${BRAK_KONTA_AKCEPTUJACEGO} ${BRAK_KONTA_KOC}`,
        );

        // Arrange
        // TODO [ZAŁOŻENIE]: zgłoszenia KOC i Pion „Zarejestrowane” w Arrange (TS_29 / TS_31) – po założeniu kont.
        const akceptujacy = await dashboardRoli(Rola.AkceptujacyKoszty);

        // Act
        await akceptujacy.goto();

        // Assert
        await expect(akceptujacy.tytulSekcji(dane.tytulZgloszenOtwartych)).toBeVisible();
        for (const typ of dane.typyNiewidoczneDlaAkceptujacego) {
          await expect(akceptujacy.wierszZgloszeniaOtwartego(typ), `zgłoszenia „${typ}”`).toHaveCount(0);
        }
      },
    );
  },
);

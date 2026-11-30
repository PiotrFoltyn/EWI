import type { UstawieniaFiltrow } from '../../src/components/panel-filtrow.component';
import { BRAK_FILTRA_JT_KOSZTOWEJ, DEFEKT_ADMINISTRATOR_AKCEPTACJA_KOSZTOW } from '../../src/data/blokady';
import { type DaneZgloszenia, zbudujDaneZgloszenia } from '../../src/data/builders/zgloszenie.builder';
import * as ts15Dane from '../../src/data/json/ts15-zmiana-przeznaczenia-mpk.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs15 } from '../../src/data/types/zgloszenia.types';
import { expect, test } from '../../src/fixtures';
import type { DashboardPage } from '../../src/pages/dashboard.page';
import { StatusZgloszenia } from '../../src/pages/podglad-zgloszenia.page';
import { PoleZmiany, type ZgloszeniePage } from '../../src/pages/zgloszenie.page';

const dane: DaneTs15 = ts15Dane;

// Administrator – scenariusz nie sprawdza uprawnień (P-38): zgłasza, akceptuje koszty i obsługuje Administrator.
test.use({ rola: Rola.Administrator });

// Sekwencyjnie: każdy przypadek wybiera „pierwszą wolną JT” – równolegle dwa testy trafiały w tę samą jednostkę
// („Dla tej jednostki istnieje już otwarte zgłoszenie”).
test.describe.configure({ mode: 'default', timeout: 240_000 });

const ZALOZENIE_ROLI = {
  type: 'założenie',
  description: 'Zgłoszenie JT składa Administrator – scenariusz nie sprawdza uprawnień (P-38).',
};

const ZALOZENIE_DANYCH = {
  type: 'założenie',
  description:
    'JT = pierwsza aktywna JT bez otwartego zgłoszenia (Rejestr); nazwa krótka i uzasadnienia z datą i godziną (builder). Zgłoszenia w „Akceptacji kosztów” nie da się wycofać – zostają na dev i blokują swoją JT (dobór dynamiczny).',
};

const ZALOZENIE_PRZEZNACZENIA = {
  type: 'założenie',
  description:
    'Zmiana przeznaczenia = odpowiedź „Tak” na „Czy nr MPK ma służyć do ewidencji kosztów?” dla JT niekosztowej (na dev brak osobnego pola „Czy zmieniamy przeznaczenie MPK”).',
};

const ZALOZENIE_AKCEPTUJACEGO = {
  type: 'założenie',
  description:
    'P-38: zgłoszenie składa i koszty akceptuje Administrator (akceptujący w osobnym kontekście – `dashboardRoli(Rola.Administrator)`). Dev 25.11.2026: Administrator ma na zgłoszeniu tylko „Przejmij”, bez decyzji kosztowej – defekt, test fixme. Akcje akceptującego z [FIG] („Pobierz do obsługi”, „Akceptuj koszty”, „Odrzuć”, okna „Zaakceptować koszty?” / „Odrzucić koszty?”).',
};

/**
 * Otwiera formularz zmiany pierwszej aktywnej JT bez otwartego zgłoszenia, zmienia nazwę krótką (unikalna wartość
 * do odnalezienia w kolejce) i odpowiada na „Czy nr MPK ma służyć do ewidencji kosztów?”.
 * @param dashboardPage - dashboard zalogowanego zgłaszającego
 * @param zgloszenie - unikalne dane zgłoszenia z buildera
 * @param kosztowe - odpowiedź na pytanie o ewidencję kosztów
 * @param filtry - filtry Rejestru doboru JT (domyślnie aktywna JT)
 * @returns wypełniony formularz (uzasadnienie uzupełnia `wyslij`)
 */
async function przygotujZmianeJt(
  dashboardPage: DashboardPage,
  zgloszenie: DaneZgloszenia,
  kosztowe: boolean,
  filtry: UstawieniaFiltrow = dane.filtryAktywnejJt,
): Promise<ZgloszeniePage> {
  const rejestr = await dashboardPage.otworzRejestrJednostek();
  const karta = await rejestr.otworzKarteBezOtwartegoZgloszenia(filtry);
  const formularz = await karta.zglosZmiane();
  await formularz.zmien(PoleZmiany.NazwaKrotka, zgloszenie.nazwaKrotka);
  await formularz.ustawEwidencjeKosztow(kosztowe, zgloszenie.uzasadnienieKosztow);
  return formularz;
}

/** Zgłoszenie zmiany przeznaczenia MPK czekające na akceptację kosztów. */
interface ZmianaWAkceptacji {
  adres: string;
  zgloszenie: DaneZgloszenia;
  zglaszajacy: DashboardPage;
  akceptujacy: DashboardPage;
}

/**
 * Administrator (jako zgłaszający) składa zmianę przeznaczenia MPK na kosztowe (status „Akceptacja kosztów”); otwiera dashboard
 * akceptującego (Administrator, osobny kontekst). Adres trafia od razu do sprzątania (po akceptacji kosztów zgłoszenie wraca do wycofania).
 * @param dashboardRoli - fixture otwierający dashboard innej roli
 * @param doZamkniecia - lista zgłoszeń do zamknięcia po teście
 * @param idPrzypadku - identyfikator przypadku do unikalnych wartości
 * @returns adres, dane zgłoszenia i dashboardy zgłaszającego oraz akceptującego
 */
async function zmianaWAkceptacji(
  dashboardRoli: (rola: Rola) => Promise<DashboardPage>,
  doZamkniecia: string[],
  idPrzypadku: string,
): Promise<ZmianaWAkceptacji> {
  const zglaszajacy = await dashboardRoli(Rola.Administrator);
  const zgloszenie = zbudujDaneZgloszenia(idPrzypadku);
  const formularz = await przygotujZmianeJt(zglaszajacy, zgloszenie, true);
  const podglad = await formularz.wyslij(zgloszenie.uzasadnienie);
  const adres = podglad.adres();
  doZamkniecia.push(adres);
  await expect(podglad.status(StatusZgloszenia.AkceptacjaKosztow)).toBeVisible();
  const akceptujacy = await dashboardRoli(Rola.Administrator);
  return { adres, zgloszenie, zglaszajacy, akceptujacy };
}

test.describe(
  'TS_15 – Zmiana przeznaczenia MPK jednostki technicznej – akceptacja kosztów',
  { tag: ['@TS_15', '@BR-ZGL-05', '@PO-06'] },
  () => {
    test(
      'TC-98 Zmiana przeznaczenia MPK na kosztowe kieruje do akceptacji kosztów',
      {
        tag: [
          '@TC-98',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.smoke,
          TAGI.kwalifikacja.regresja,
        ],
        annotation: [ZALOZENIE_ROLI, ZALOZENIE_DANYCH, ZALOZENIE_PRZEZNACZENIA],
      },
      async ({ dashboardPage }) => {
        // Arrange
        const zgloszenie = zbudujDaneZgloszenia('TC-98');
        const formularz = await przygotujZmianeJt(dashboardPage, zgloszenie, true);

        // Act
        // Zgłoszenie w „Akceptacji kosztów” nie jest wycofywane – zgodnie z TC-106 ta akcja nie jest dostępna.
        const podglad = await formularz.wyslij(zgloszenie.uzasadnienie);

        // Assert
        await expect(podglad.komunikat).toHaveText(dane.komunikatWyslania);
        await expect(podglad.status(StatusZgloszenia.AkceptacjaKosztow)).toBeVisible();
      },
    );

    test(
      'TC-99 Zgłoszenie w akceptacji kosztów jest niewidoczne dla administratora',
      {
        tag: ['@TC-99', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          ZALOZENIE_ROLI,
          ZALOZENIE_DANYCH,
          {
            type: 'założenie',
            description:
              'Kolejka „Zgłoszenia do obsługi” wyszukiwana po nowej nazwie krótkiej (unikalna, z datą i godziną).',
          },
        ],
      },
      async ({ dashboardPage }) => {
        // Arrange
        const zgloszenie = zbudujDaneZgloszenia('TC-99');
        const formularz = await przygotujZmianeJt(dashboardPage, zgloszenie, true);
        const podglad = await formularz.wyslij(zgloszenie.uzasadnienie);
        await expect(podglad.status(StatusZgloszenia.AkceptacjaKosztow)).toBeVisible();
        await dashboardPage.goto();

        // Act
        await dashboardPage.wyszukajWKolejce(zgloszenie.nazwaKrotka);

        // Assert
        await expect(dashboardPage.wierszeKolejki.filter({ hasText: zgloszenie.nazwaKrotka })).toHaveCount(0);
      },
    );

    test(
      'TC-100 Zmiana bez zmiany przeznaczenia MPK trafia od razu do administratora',
      {
        tag: ['@TC-100', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          ZALOZENIE_ROLI,
          ZALOZENIE_DANYCH,
          { type: 'założenie', description: 'Zmieniana nazwa krótka (zamiast długiej) – unikalna wartość z buildera.' },
        ],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const zgloszenie = zbudujDaneZgloszenia('TC-100');
        const formularz = await przygotujZmianeJt(dashboardPage, zgloszenie, false);

        // Act
        const podglad = await formularz.wyslij(zgloszenie.uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await expect(podglad.wierszZmiany(dane.poleZmianyNazwyKrotkiej, zgloszenie.nazwaKrotka)).toBeVisible();
      },
    );

    test(
      'TC-101 Zmiana przeznaczenia MPK z kosztowego na niekosztowe',
      {
        tag: ['@TC-101', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@P-22'],
        annotation: [
          {
            type: 'założenie',
            description:
              'P-22 (potwierdzone 18.11): akceptacja kosztów tylko przy zmianie na „Tak” – zmiana „Tak” → „Nie” trafia od razu do administratora. JT kosztowa = pierwsza aktywna JT z rodzajem MPK „W” bez otwartego zgłoszenia; zgłasza Administrator (P-38).',
          },
          {
            type: 'blokada',
            description:
              'Dev 25.11.2026: filtr Rejestru „Rodzaj MPK” nie ma kodu „W” – brak sposobu doboru JT kosztowej (jak TS_32 / TC-231). Test pominięty (fixme).',
          },
        ],
      },
      async ({ dashboardPage, zgloszeniaDoZamkniecia }) => {
        test.fixme(true, BRAK_FILTRA_JT_KOSZTOWEJ);

        // Arrange
        const zgloszenie = zbudujDaneZgloszenia('TC-101');
        const formularz = await przygotujZmianeJt(dashboardPage, zgloszenie, false, dane.filtryJtKosztowej);

        // Act
        const podglad = await formularz.wyslij(zgloszenie.uzasadnienie);
        zgloszeniaDoZamkniecia.push(podglad.adres());

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await expect(podglad.wierszeHistorii(StatusZgloszenia.AkceptacjaKosztow)).toHaveCount(0);
      },
    );

    test(
      'TC-102 Akceptacja kosztów przez Akceptującego koszty',
      {
        tag: ['@TC-102', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          ZALOZENIE_AKCEPTUJACEGO,
          {
            type: 'założenie',
            description:
              'Wpis o akceptacji kosztów = wiersz historii ze statusem „Akceptacja kosztów” i loginem akceptującego (jak TS_32 / TC-227); data wpisu niesprawdzana (format kolumny „Data” niezweryfikowany).',
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        test.fixme(true, DEFEKT_ADMINISTRATOR_AKCEPTACJA_KOSZTOW);

        // Arrange
        const { adres, zgloszenie, akceptujacy } = await zmianaWAkceptacji(
          dashboardRoli,
          zgloszeniaDoZamkniecia,
          'TC-102',
        );
        const loginAkceptujacego = await akceptujacy.zalogowanyLogin();
        const podglad = await akceptujacy.otworzZgloszenie(adres);
        await podglad.pobierzDoObslugi();
        await expect(podglad.daneZgloszenia).toContainText(zgloszenie.uzasadnienieKosztow);

        // Act
        await podglad.akceptujKoszty();

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await dashboardPage.goto();
        await dashboardPage.poWczytaniuKolejek();
        await dashboardPage.wyszukajWKolejce(zgloszenie.nazwaKrotka);
        await expect(dashboardPage.wierszKolejki(zgloszenie.nazwaKrotka)).toHaveCount(1);
        const widokAdministratora = await dashboardPage.otworzZgloszenie(adres);
        await expect(
          widokAdministratora
            .wierszeHistorii(StatusZgloszenia.AkceptacjaKosztow)
            .filter({ hasText: loginAkceptujacego }),
        ).not.toHaveCount(0);
      },
    );

    test(
      'TC-103 Akceptujący koszty widzi dane zgłoszenia tylko do odczytu',
      {
        tag: ['@TC-103', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e],
        annotation: [
          ZALOZENIE_AKCEPTUJACEGO,
          {
            type: 'założenie',
            description:
              'Zgłoszenie pobrane do obsługi („Pobierz do obsługi”) – dopiero wtedy akceptujący ma akcje decyzji. Tylko do odczytu = brak kontrolek edycji w podglądzie. Zgłoszenie zostaje w „Akceptacji kosztów” (nie da się wycofać) i blokuje swoją JT.',
          },
        ],
      },
      async ({ dashboardRoli, zgloszeniaDoZamkniecia }) => {
        test.fixme(true, DEFEKT_ADMINISTRATOR_AKCEPTACJA_KOSZTOW);

        // Arrange
        const { adres, akceptujacy } = await zmianaWAkceptacji(dashboardRoli, zgloszeniaDoZamkniecia, 'TC-103');
        const podglad = await akceptujacy.otworzZgloszenie(adres);

        // Act
        await podglad.pobierzDoObslugi();

        // Assert
        await expect(podglad.status(StatusZgloszenia.AkceptacjaKosztow)).toBeVisible();
        await expect(podglad.kontrolkiEdycji).toHaveCount(0);
        await expect(podglad.przyciskiAkcji).toHaveCount(dane.akcjeAkceptujacego.length);
        await expect(podglad.przyciskAkceptujKoszty).toBeVisible();
        await expect(podglad.przyciskOdrzuc).toBeVisible();
      },
    );

    test(
      'TC-104 Odrzucenie kosztów bez komentarza',
      {
        tag: ['@TC-104', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          ZALOZENIE_AKCEPTUJACEGO,
          {
            type: 'założenie',
            description:
              'Komunikat walidacji pustego „Komentarz dla zgłaszającego” = „Wpisz komentarz.” – jak w oknach odrzucenia i zwrotu administratora (TS_20, TS_21). Zgłoszenie zostaje w „Akceptacji kosztów” i blokuje swoją JT.',
          },
        ],
      },
      async ({ dashboardRoli, zgloszeniaDoZamkniecia }) => {
        test.fixme(true, DEFEKT_ADMINISTRATOR_AKCEPTACJA_KOSZTOW);

        // Arrange
        const { adres, akceptujacy } = await zmianaWAkceptacji(dashboardRoli, zgloszeniaDoZamkniecia, 'TC-104');
        const podglad = await akceptujacy.otworzZgloszenie(adres);
        await podglad.pobierzDoObslugi();
        await podglad.otworzOdrzucenieKosztow();

        // Act
        await podglad.sprobujOdrzucicKoszty('');

        // Assert
        await expect(
          podglad.oknoOdrzuceniaKosztow.getByText(dane.komunikatBrakuKomentarza, { exact: true }),
        ).toBeVisible();
        await expect(podglad.oknoOdrzuceniaKosztow).toBeVisible();
        await expect(podglad.status(StatusZgloszenia.AkceptacjaKosztow)).toBeVisible();
        await expect(podglad.wierszeHistorii(StatusZgloszenia.Odrzucone)).toHaveCount(0);
      },
    );

    test(
      'TC-105 Odrzucenie kosztów z komentarzem',
      {
        tag: ['@TC-105', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: ZALOZENIE_AKCEPTUJACEGO,
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        test.fixme(true, DEFEKT_ADMINISTRATOR_AKCEPTACJA_KOSZTOW);

        // Arrange
        const { adres, zgloszenie, zglaszajacy, akceptujacy } = await zmianaWAkceptacji(
          dashboardRoli,
          zgloszeniaDoZamkniecia,
          'TC-105',
        );
        const podglad = await akceptujacy.otworzZgloszenie(adres);
        await podglad.pobierzDoObslugi();

        // Act
        await podglad.odrzucKoszty(dane.komentarzOdrzucenia);

        // Assert
        await expect(podglad.status(StatusZgloszenia.Odrzucone)).toBeVisible();
        const widokZglaszajacego = await zglaszajacy.otworzZgloszenie(adres);
        await expect(widokZglaszajacego.daneZgloszenia).toContainText(dane.komentarzOdrzucenia);
        await dashboardPage.goto();
        await dashboardPage.poWczytaniuKolejek();
        await dashboardPage.wyszukajWKolejce(zgloszenie.nazwaKrotka);
        // Fraza zastosowana (brak innych wierszy) – inaczej `toHaveCount(0)` przeszłoby na liście sprzed wyszukania.
        await expect(dashboardPage.wierszeKolejki.filter({ hasNotText: zgloszenie.nazwaKrotka })).toHaveCount(0);
        await expect(dashboardPage.wierszKolejki(zgloszenie.nazwaKrotka)).toHaveCount(0);
      },
    );

    test(
      'TC-106 Brak wycofania zgłoszenia w statusie „Akceptacja kosztów”',
      {
        tag: ['@TC-106', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [ZALOZENIE_ROLI, ZALOZENIE_DANYCH],
      },
      async ({ dashboardPage }) => {
        // Arrange
        const zgloszenie = zbudujDaneZgloszenia('TC-106');
        const formularz = await przygotujZmianeJt(dashboardPage, zgloszenie, true);
        const wyslane = await formularz.wyslij(zgloszenie.uzasadnienie);
        await expect(wyslane.status(StatusZgloszenia.AkceptacjaKosztow)).toBeVisible();

        // Act
        const podglad = await wyslane.otworzPonownie();

        // Assert
        await expect(podglad.status(StatusZgloszenia.AkceptacjaKosztow)).toBeVisible();
        await expect(podglad.przyciskWycofaj).toHaveCount(0);
      },
    );
  },
);

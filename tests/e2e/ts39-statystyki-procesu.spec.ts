import { dataPl } from '../../src/components/kalendarz.component';
import { dataZaDni } from '../../src/data/builders/zgloszenie.builder';
import * as ts39Dane from '../../src/data/json/ts39-statystyki-procesu.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs39 } from '../../src/data/types/raporty.types';
import { expect, test } from '../../src/fixtures';
import { zlozZmiane, zrealizujZmiane } from '../../src/flows/obieg-zgloszenia.flow';
import { KafelekZgloszen, KolumnaKolejki } from '../../src/pages/dashboard.page';
import { KolumnaStatystyk, LicznikStatystyk, type RaportyPage } from '../../src/pages/raporty.page';
import { czytajArkusz, tekstKomorki, zapiszPobranie } from '../../src/utils/excel';

const dane: DaneTs39 = ts39Dane;

test.use({ rola: Rola.Administrator });

test.describe.configure({ mode: 'default', timeout: 300_000 });

const ZALOZENIE_STATYSTYK = {
  type: 'założenie',
  description:
    'Dev 23.11.2026: statystyki procesu to sekcja „Statystyki zdarzeń parametryzacyjnych” na ekranie „Raporty” (okres od / do, typ jednostki, liczniki W / A / U, tabela wg typu, „Eksportuj do Excela”) – nie dashboard.',
};

/**
 * Odczytuje liczbę z komórki tabeli statystyk.
 * @param raporty - ekran Raporty
 * @param typ - typ jednostki w wierszu
 * @param kolumna - kolumna z `KolumnaStatystyk`
 * @returns liczba zdarzeń
 */
async function liczbaZdarzen(raporty: RaportyPage, typ: string, kolumna: KolumnaStatystyk): Promise<number> {
  return Number(await raporty.komorkaStatystyk(raporty.wierszStatystyk(typ), kolumna).innerText());
}

test.describe(
  'TS_39 – Dashboard administratora i statystyki procesu',
  { tag: ['@TS_39', '@BR-RAP-08', '@KO-23', '@KO-5.2'] },
  () => {
    test(
      'TC-274 Liczniki kafelków zgodne z rejestrem zgłoszeń',
      {
        tag: ['@TC-274', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: {
          type: 'założenie',
          description:
            'Rejestr zgłoszeń = kolejka „Zgłoszenia do obsługi” przefiltrowana kafelkiem. Liczba wierszy porównywana na pierwszej stronie (10 wierszy) – przy liczniku > 10 wynik niemiarodajny. Dane wspólne – równoległe zgłoszenia zmienią wynik.',
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        await dashboardPage.poWczytaniuKolejek();

        for (const kafelek of [KafelekZgloszen.DoPrzejecia, KafelekZgloszen.WRealizacji, KafelekZgloszen.CzekaNaSap]) {
          const licznik = await dashboardPage.licznikKafelka(kafelek);

          // Act
          await dashboardPage.pokazZgloszenia(kafelek);

          // Assert
          await expect(dashboardPage.wierszeKolejki, `kafelek „${kafelek}”`).toHaveCount(Math.min(licznik, 10));
        }
      },
    );

    test(
      'TC-275 Statystyki zadań w wybranym okresie',
      {
        tag: ['@TC-275', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: [
          ZALOZENIE_STATYSTYK,
          {
            type: 'założenie',
            description:
              'Zamiast stałych danych („3 utworzenia KOC, 2 zmiany JT”) test realizuje w Arrange jedną zmianę JT i sprawdza wzrost „Aktualizacje danych (A)” JT o 1 w okresie „dziś”. Jednostka zostaje zmieniona na dev.',
          },
        ],
      },
      async ({ dashboardPage, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const dzis = dataZaDni(0);
        let raporty = await dashboardPage.otworzRaporty();
        await raporty.pokazStatystyki({ od: dzis, do: dzis, typ: dane.typStatystykJt });
        await expect(raporty.wierszStatystyk(dane.typStatystykJt)).toBeVisible();
        const aktualizacjePrzed = await liczbaZdarzen(raporty, dane.typStatystykJt, KolumnaStatystyk.Aktualizacje);
        const { adres } = await zlozZmiane(
          dashboardPage,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-275',
          dane.dniDoZmiany,
        );
        await zrealizujZmiane(dashboardPage, adres);
        raporty = await dashboardPage.otworzRaporty();

        // Act
        await raporty.pokazStatystyki({ od: dzis, do: dzis, typ: dane.typStatystykJt });

        // Assert
        await expect
          .poll(() => liczbaZdarzen(raporty, dane.typStatystykJt, KolumnaStatystyk.Aktualizacje))
          .toBe(aktualizacjePrzed + 1);
      },
    );

    test(
      'TC-276 Eksport statystyk do xlsx',
      {
        tag: ['@TC-276', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: [
          ZALOZENIE_STATYSTYK,
          {
            type: 'założenie',
            description:
              'Otwarcie w Excelu = poprawny xlsx czytany biblioteką. Zgodność: dla każdego wiersza tabeli na ekranie plik ma wiersz z tym typem i tymi samymi W / A / U (układ arkusza nieznany – wyszukiwanie po tekście).',
          },
        ],
      },
      async ({ dashboardPage }, testInfo) => {
        // Arrange
        const raporty = await dashboardPage.otworzRaporty();
        await expect(raporty.wierszeStatystyk.first()).toBeVisible();
        const naEkranie = await Promise.all(
          (await raporty.wierszeStatystyk.all()).map(async (wiersz) =>
            (await wiersz.getByRole('gridcell').allInnerTexts()).map((tekst) => tekst.trim()),
          ),
        );

        // Act
        const plik = await zapiszPobranie(await raporty.eksportujStatystyki(), testInfo);

        // Assert
        const wierszePliku = (await czytajArkusz(plik)).wiersze.map((wiersz) => wiersz.map(tekstKomorki));
        for (const komorki of naEkranie) {
          const typ = komorki[KolumnaStatystyk.TypJednostki] ?? '';
          const liczby = [KolumnaStatystyk.Nowe, KolumnaStatystyk.Aktualizacje, KolumnaStatystyk.Zamkniete].map(
            (kolumna) => komorki[kolumna] ?? '',
          );
          const wPliku = wierszePliku.find((wiersz) => wiersz.includes(typ));
          expect(wPliku, `wiersz „${typ}” w pliku`).toBeDefined();
          expect(wPliku?.filter((komorka) => /^\d+$/.test(komorka)).slice(0, 3), `W / A / U „${typ}”`).toEqual(liczby);
        }
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-277 Eksport statystyk do csv',
      { tag: ['@TC-277', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e] },
      () => {
        test.fixme(
          true,
          'Dev 23.11.2026: statystyki mają tylko „Eksportuj do Excela” – brak eksportu do csv (KO 23.4).',
        );
      },
    );

    test(
      'TC-278 Statystyki zdarzeń parametryzacyjnych W / A / U',
      {
        tag: ['@TC-278', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: [
          ZALOZENIE_STATYSTYK,
          {
            type: 'założenie',
            description:
              'Brak danych testowych o znanej liczbie zdarzeń SJO – sprawdzana spójność: tabela pokazuje tylko SJO (i „Suma”), a liczniki W / A / U i „Razem” równe wierszowi SJO.',
          },
        ],
      },
      async ({ dashboardPage }) => {
        // Arrange
        const raporty = await dashboardPage.otworzRaporty();

        // Act
        await raporty.pokazStatystyki({ typ: dane.typStatystykSjo });

        // Assert
        // Czeka, aż tabela po „Wyszukaj” pokaże wyłącznie SJO (i wiersz „Suma”).
        await expect(
          raporty.wierszeStatystyk.filter({ hasNotText: dane.typStatystykSjo }).filter({ hasNotText: dane.wierszSumy }),
        ).toHaveCount(0);
        await expect(raporty.wierszStatystyk(dane.typStatystykSjo)).toHaveCount(1);
        const wiersz = raporty.wierszStatystyk(dane.typStatystykSjo);
        const pary: [LicznikStatystyk, KolumnaStatystyk][] = [
          [LicznikStatystyk.Nowe, KolumnaStatystyk.Nowe],
          [LicznikStatystyk.Aktualizacje, KolumnaStatystyk.Aktualizacje],
          [LicznikStatystyk.Zamkniete, KolumnaStatystyk.Zamkniete],
          [LicznikStatystyk.Razem, KolumnaStatystyk.Razem],
        ];
        for (const [licznik, kolumna] of pary) {
          await expect(raporty.licznikStatystyk(licznik), licznik).toHaveText(
            await raporty.komorkaStatystyk(wiersz, kolumna).innerText(),
          );
        }
      },
    );

    test(
      'TC-279 Filtr kolejki zgłoszeń po dacie',
      {
        tag: ['@TC-279', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@KO-5.2'],
        annotation: {
          type: 'założenie',
          description:
            'Dev 23.11.2026: panel „Filtry” kolejki ma „Data obowiązywania od / do” – brak filtra daty zgłoszenia. Sprawdzany filtr daty obowiązywania = wczoraj (kolumna „Data obow.”). Przy braku takich zgłoszeń lista jest pusta – wynik niemiarodajny.',
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        const wczoraj = dataZaDni(dane.dniFiltraKolejki);
        await dashboardPage.poWczytaniuKolejek();

        // Act
        await dashboardPage.filtrujKolejkePoDacieObowiazywania(wczoraj, wczoraj);

        // Assert
        const wiersze = dashboardPage.wierszeKolejki;
        const kolumnaDat = wiersze.locator(`td:nth-child(${KolumnaKolejki.DataObowiazywania + 1})`);
        await expect(kolumnaDat.filter({ hasNotText: dataPl(wczoraj) })).toHaveCount(0);
      },
    );

    test(
      'TC-280 Brak dostępu do statystyk dla Użytkownika podstawowego',
      {
        tag: ['@TC-280', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: {
          type: 'założenie',
          description:
            'Statystyki nie mają osobnego adresu – to sekcja ekranu „Raporty” (`/EWI/Reports`), dostępnego dla wszystkich ról. Sprawdzany brak sekcji statystyk dla Użytkownika podstawowego.',
        },
      },
      async ({ dashboardRoli }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);

        // Act
        const raporty = await uzytkownik.otworzRaporty();

        // Assert
        await expect(raporty.tabelaPlikow).toBeVisible();
        await expect(raporty.tytulStatystyk).toHaveCount(0);
        await expect(raporty.przyciskEksportujStatystyki).toHaveCount(0);
      },
    );
  },
);

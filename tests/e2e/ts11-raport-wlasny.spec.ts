import * as ts11Dane from '../../src/data/json/ts11-raport-wlasny.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs11 } from '../../src/data/types/raporty.types';
import { expect, test } from '../../src/fixtures';
import { RaportStandardowy, type WynikRaportuAdHoc } from '../../src/pages/raporty.page';
import { czytajArkusz, wierszeDanych, zapiszPobranie } from '../../src/utils/excel';
import { dzisiejszaDataIso } from '../../src/utils/wzorce';
import type { TestInfo } from '@playwright/test';

const dane: DaneTs11 = ts11Dane;
const { kolumny } = dane;

// Administrator: karta „Raport ad hoc” („Generuj raport” → „Ostatni raport ad hoc” → „Pobierz”).
// TODO [ZAŁOŻENIE]: przenieść na Rola.UzytkownikPodstawowy, gdy jego karta „Własny raport” zacznie działać –
// dev 19.11.2026: „Generuj i pobierz raport” nie aktywuje się mimo obu dat (defekt).
test.use({ rola: Rola.Administrator });

// Generowanie raportu ad hoc jest globalne (jedno naraz, „Generuj raport” zablokowany w trakcie) – testy pliku
// sekwencyjnie, żeby nie przechwytywały sobie wyników ani nie czekały na cudze zlecenia (dev 24.11.2026).
test.describe.configure({ mode: 'default', timeout: 300_000 });

const DEFEKT_FILTROW =
  'DEFEKT (dev 18.11.2026, potwierdzony 24.11.2026): filtry nazwa / PS / MPK / O-ZSI raportu ad hoc nie zawężają wyniku – z filtrem MPK Y2D10000 plik zawiera zmiany wszystkich jednostek z okresu (42 141 wierszy), z filtrem nazwy plik jest pusty mimo zmiany „Utworzenie” jednostki. Do zgłoszenia zespołowi EWI.';

const ZALOZENIE_AD_HOC = {
  type: 'założenie',
  description:
    'BR-RAP-09: „raport własny” = Raport ad hoc na ekranie Raporty – zestawienie zmian jednostek w okresie „Data obowiązywania od–do” (obie daty wymagane przez aplikację, dev 18.11.2026) zawężone filtrem. Filtry nazwa/PS/MPK/O-ZSI wybierane z listy (wyszukiwanie min. 3 znaki).',
};

/**
 * Data z JSON („RRRR-MM-DD”) jako `Date` w południe – bez przesunięć strefy przy wyborze dnia w kalendarzu.
 * @param iso - data w formacie ISO
 * @returns data
 */
const data = (iso: string): Date => new Date(`${iso}T12:00:00`);

/**
 * Wiersze danych pobranego raportu ad hoc (pusta lista, gdy zamiast pliku był komunikat).
 * @param wynik - wynik generowania
 * @param testInfo - informacje o teście (katalog zapisu)
 * @returns wiersze danych jako obiekty kolumna → tekst
 */
async function wierszeRaportu(wynik: WynikRaportuAdHoc, testInfo: TestInfo): Promise<Record<string, string>[]> {
  return wynik.pobranie
    ? wierszeDanych(await czytajArkusz(await zapiszPobranie(wynik.pobranie, testInfo)), dane.wierszNaglowkow)
    : [];
}

/**
 * Wiersze raportu, w których kolumna ma inną wartość niż wybrana w filtrze (do 5 – czytelny komunikat błędu).
 * @param wiersze - wiersze raportu
 * @param kolumna - nagłówek kolumny z `dane.kolumny`
 * @param wartosc - wartość wybrana w filtrze
 * @returns wiersze niespełniające filtra
 */
function wierszeZInnaWartoscia(
  wiersze: Record<string, string>[],
  kolumna: string,
  wartosc: string,
): Record<string, string>[] {
  return wiersze.filter((wiersz) => wiersz[kolumna] !== wartosc).slice(0, 5);
}

/**
 * Daty obowiązywania spoza okresu raportu (do 5 – czytelny komunikat błędu). Daty ISO porównywane jako tekst.
 * @param wiersze - wiersze raportu
 * @param od - początek okresu (RRRR-MM-DD)
 * @param doDnia - koniec okresu (RRRR-MM-DD)
 * @returns daty poza okresem
 */
function datyPozaOkresem(wiersze: Record<string, string>[], od: string, doDnia: string): string[] {
  return wiersze
    .map((wiersz) => wiersz[kolumny.dataObowiazywania] ?? '')
    .filter((dataZmiany) => dataZmiany < od || dataZmiany > doDnia)
    .slice(0, 5);
}

test.describe('TS_11 – Raport własny użytkownika', { tag: ['@TS_11', '@BR-RAP-09'] }, () => {
  test(
    'TC-57 Raport własny z filtrem fragmentem nazwy',
    {
      tag: ['@TC-57', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
      annotation: [
        ZALOZENIE_AD_HOC,
        { type: 'założenie', description: 'Filtr nazwy to wybór jednostki z listy wyszukiwanej fragmentem nazwy.' },
      ],
    },
    async ({ dashboardPage }, testInfo) => {
      test.fixme(true, DEFEKT_FILTROW);

      // Arrange
      const { od, nazwa } = dane.tc57;
      const raporty = await dashboardPage.otworzRaporty();

      // Act
      const wynik = await raporty.generujAdHoc({
        dataOd: data(od),
        dataDo: data(dzisiejszaDataIso()),
        filtry: { nazwaPelna: nazwa },
      });

      // Assert
      const wiersze = await wierszeRaportu(wynik, testInfo);
      expect(wiersze.length, 'raport zawiera zmiany jednostki').toBeGreaterThan(0);
      expect(wierszeZInnaWartoscia(wiersze, kolumny.nazwa, nazwa), 'wiersze z inną nazwą').toEqual([]);
    },
  );

  test(
    'TC-58 Raport własny z filtrem PS',
    {
      tag: ['@TC-58', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
      annotation: ZALOZENIE_AD_HOC,
    },
    async ({ dashboardPage }, testInfo) => {
      test.fixme(true, DEFEKT_FILTROW);

      // Arrange
      const { od, ps } = dane.tc58;
      const raporty = await dashboardPage.otworzRaporty();

      // Act
      const wynik = await raporty.generujAdHoc({
        dataOd: data(od),
        dataDo: data(dzisiejszaDataIso()),
        filtry: { ps },
      });

      // Assert
      const wiersze = await wierszeRaportu(wynik, testInfo);
      expect(wiersze.length, 'raport zawiera zmiany jednostki').toBeGreaterThan(0);
      expect(wierszeZInnaWartoscia(wiersze, kolumny.ps, ps), 'wiersze z innym PS').toEqual([]);
    },
  );

  test(
    'TC-59 Raport własny z filtrem MPK',
    {
      tag: ['@TC-59', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
      annotation: ZALOZENIE_AD_HOC,
    },
    async ({ dashboardPage }, testInfo) => {
      test.fixme(true, DEFEKT_FILTROW);

      // Arrange
      const { od, mpk } = dane.tc59;
      const raporty = await dashboardPage.otworzRaporty();

      // Act
      const wynik = await raporty.generujAdHoc({
        dataOd: data(od),
        dataDo: data(dzisiejszaDataIso()),
        filtry: { mpk },
      });

      // Assert
      const wiersze = await wierszeRaportu(wynik, testInfo);
      expect(wiersze.length, 'raport zawiera zmiany jednostki').toBeGreaterThan(0);
      expect(wierszeZInnaWartoscia(wiersze, kolumny.mpk, mpk), 'wiersze z innym MPK').toEqual([]);
    },
  );

  test(
    'TC-60 Raport własny z filtrem O-ZSI',
    {
      tag: ['@TC-60', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
      annotation: ZALOZENIE_AD_HOC,
    },
    async ({ dashboardPage }, testInfo) => {
      test.fixme(true, DEFEKT_FILTROW);

      // Arrange
      const { od, ozsi } = dane.tc60;
      const raporty = await dashboardPage.otworzRaporty();

      // Act
      const wynik = await raporty.generujAdHoc({
        dataOd: data(od),
        dataDo: data(dzisiejszaDataIso()),
        filtry: { ozsi },
      });

      // Assert
      const wiersze = await wierszeRaportu(wynik, testInfo);
      expect(wiersze.length, 'raport zawiera zmiany jednostki').toBeGreaterThan(0);
      expect(wierszeZInnaWartoscia(wiersze, kolumny.ozsi, ozsi), 'wiersze z innym O-ZSI').toEqual([]);
    },
  );

  test(
    'TC-61 Raport własny z filtrem datą obowiązywania',
    {
      tag: ['@TC-61', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
      annotation: [
        ZALOZENIE_AD_HOC,
        { type: 'założenie', description: 'Okres od 14.11.2026 do dziś – zmiany po imporcie (dev).' },
      ],
    },
    async ({ dashboardPage }, testInfo) => {
      // Arrange
      const { od } = dane.tc61;
      const doDnia = dzisiejszaDataIso();
      const raporty = await dashboardPage.otworzRaporty();

      // Act
      const wynik = await raporty.generujAdHoc({ dataOd: data(od), dataDo: data(doDnia) });

      // Assert
      expect(wynik.komunikat, 'raport powstał (bez komunikatu o braku danych)').toBeNull();
      expect(wynik.pobranie?.suggestedFilename(), 'pobrano plik raportu dla okresu').toBe(
        `Raport ad hoc ${od}-${doDnia}.xlsx`,
      );
      const wiersze = await wierszeRaportu(wynik, testInfo);
      expect(wiersze.length, 'raport zawiera zmiany z okresu').toBeGreaterThan(0);
      expect(datyPozaOkresem(wiersze, od, doDnia), 'daty obowiązywania poza okresem').toEqual([]);
    },
  );

  test(
    'TC-62 Raport własny z kombinacją filtrów',
    {
      tag: ['@TC-62', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
      annotation: ZALOZENIE_AD_HOC,
    },
    async ({ dashboardPage }, testInfo) => {
      test.fixme(true, DEFEKT_FILTROW);

      // Arrange
      const { od, nazwa } = dane.tc62;
      const doDnia = dzisiejszaDataIso();
      const raporty = await dashboardPage.otworzRaporty();

      // Act
      const wynik = await raporty.generujAdHoc({
        dataOd: data(od),
        dataDo: data(doDnia),
        filtry: { nazwaPelna: nazwa },
      });

      // Assert
      const wiersze = await wierszeRaportu(wynik, testInfo);
      expect(wiersze.length, 'raport zawiera zmiany jednostki').toBeGreaterThan(0);
      expect(wierszeZInnaWartoscia(wiersze, kolumny.nazwa, nazwa), 'wiersze z inną nazwą').toEqual([]);
      expect(datyPozaOkresem(wiersze, od, doDnia), 'daty obowiązywania poza okresem').toEqual([]);
    },
  );

  test(
    'TC-63 Raport własny bez wyników',
    {
      tag: ['@TC-63', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
      annotation: [
        ZALOZENIE_AD_HOC,
        {
          type: 'założenie',
          description:
            'P-04: wartości „ZZZZZZZZ” nie da się wybrać z listy MPK – brak wyników uzyskany okresem bez zmian (styczeń 2020). Informacja o braku danych = wiersz „Ostatni raport ad hoc nie powstał (…): Brak zmian jednostek dla wybranych filtrów.” (dev 19.11.2026), bez pliku.',
        },
      ],
    },
    async ({ dashboardPage }) => {
      // Arrange
      const { od, do: doDnia, komunikatBrakuZmian } = dane.tc63;
      const raporty = await dashboardPage.otworzRaporty();

      // Act
      const wynik = await raporty.generujAdHoc({ dataOd: data(od), dataDo: data(doDnia) });

      // Assert
      expect(wynik.pobranie, 'brak pliku dla okresu bez zmian').toBeNull();
      expect(wynik.komunikat, 'EWI informuje o braku danych (P-04)').toBe(komunikatBrakuZmian);
    },
  );

  test(
    'TC-64 Pobranie raportu przygotowanego przez Administratora',
    {
      tag: [
        '@TC-64',
        TAGI.priorytet.wysoki,
        TAGI.rodzaj.pozytywny,
        TAGI.warstwa.e2e,
        TAGI.kwalifikacja.smoke,
        TAGI.kwalifikacja.regresja,
      ],
      annotation: {
        type: 'założenie',
        description:
          'Raport udostępniony przez Administratora = ostatnio wygenerowany plik dla odbiorców (Temat 5013) – akcja „Pobierz”. Uruchamiane jako Administrator (rola scenariusza).',
      },
    },
    async ({ dashboardPage }, testInfo) => {
      // Arrange
      const raporty = await dashboardPage.otworzRaporty();

      // Act
      const plik = await zapiszPobranie(await raporty.pobierz(RaportStandardowy.Temat5013), testInfo);

      // Assert
      const arkusz = await czytajArkusz(plik);
      expect(wierszeDanych(arkusz, dane.wierszNaglowkowTemat5013).length, 'plik zawiera jednostki').toBeGreaterThan(0);
    },
  );
});

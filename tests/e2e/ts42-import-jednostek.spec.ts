import * as ts42Dane from '../../src/data/json/ts42-import-jednostek.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs42 } from '../../src/data/types/raporty.types';
import { expect, test } from '../../src/fixtures';
import type { DashboardPage } from '../../src/pages/dashboard.page';
import type { ImportJednostekPage } from '../../src/pages/import-jednostek.page';
import { EtykietaPola } from '../../src/pages/karta-jednostki.page';
import { zapiszPlikLosowy, zapiszXlsxTestowy } from '../../src/utils/pliki-testowe';

const dane: DaneTs42 = ts42Dane;

test.use({ rola: Rola.Administrator });

const MB = 1024 * 1024;

const ZALOZENIE_WALIDACJI = {
  type: 'założenie',
  description:
    'Walidacje plików bez faktycznego importu – pliki testowe generowane w katalogu wyników testu (`src/utils/pliki-testowe.ts`). Pola plików i treści komunikatów niezweryfikowane (P-04) – wzorce fragmentów w .json. „Import nie startuje” = najnowszy wiersz „Historii importów” bez zmian.',
};

const IMPORT_NA_DEV =
  'P-49: import tylko przed uruchomieniem – pełny import nadpisuje jednostki współdzielonego dev (także zmienione w EWI po migracji), a wzorcowe pliki migracyjne są poza repozytorium. Do wykonania manualnie / na odtwarzalnym środowisku.';

/**
 * Otwiera zakładkę „Import jednostek”.
 * @param dashboard - dashboard Administratora
 * @returns załadowana zakładka importu
 */
async function otworzImport(dashboard: DashboardPage): Promise<ImportJednostekPage> {
  return (await dashboard.otworzZarzadzanie()).otworzImport();
}

test.describe(
  'TS_42 – Import jednostek z plików Temat5013 i MPK_DICT',
  { tag: ['@TS_42', '@BR-DAN-01', '@BR-DAN-02', '@BR-NUM-09', '@KO-24.4', '@KO-24.5'] },
  () => {
    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-297 Import obu plików z postępem i historią',
      {
        tag: [
          '@TC-297',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.smoke,
          TAGI.kwalifikacja.regresja,
        ],
      },
      () => {
        // TODO [ZAŁOŻENIE]: historia importu sprawdzona na imporcie z 13.11.2026 – TS_12 / TC-65, TC-67.
        test.fixme(true, IMPORT_NA_DEV);
      },
    );

    test(
      'TC-298 Import tylko jednego pliku',
      {
        tag: ['@TC-298', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          ZALOZENIE_WALIDACJI,
          {
            type: 'założenie',
            description:
              'Dev 23.11.2026: pod formularzem stale widnieje „Wgraj oba pliki: Temat 5013 i MPK_DICT.” – asercja sprawdza brak nowego importu i ten komunikat (zablokowany „Importuj” też jest poprawną reakcją).',
          },
        ],
      },
      async ({ dashboardPage }, testInfo) => {
        // Arrange
        const importJednostek = await otworzImport(dashboardPage);
        const najnowszyPrzed = await importJednostek.wierszeHistorii.first().innerText();
        const temat5013 = await zapiszXlsxTestowy(
          testInfo.outputPath('Temat5013.xlsx'),
          dane.temat5013.naglowki,
          dane.temat5013.wierszNaglowkow,
        );
        await importJednostek.wskazPliki({ temat5013 });

        // Act
        await importJednostek.sprobujImportowac();

        // Assert
        await expect(importJednostek.komunikatZWzorcem(dane.wzorceKomunikatow.obaPliki)).toBeVisible();
        const poProbie = await otworzImport(dashboardPage);
        await expect(poProbie.wierszeHistorii.first()).toHaveText(najnowszyPrzed);
      },
    );

    test(
      'TC-299 Import pliku .xls',
      {
        tag: ['@TC-299', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e],
        annotation: [
          ZALOZENIE_WALIDACJI,
          {
            type: 'założenie',
            description: 'Plik .xls z losową treścią (walidacja po rozszerzeniu) wskazany jako MPK_DICT.',
          },
        ],
      },
      async ({ dashboardPage }, testInfo) => {
        // Arrange
        const importJednostek = await otworzImport(dashboardPage);
        const najnowszyPrzed = await importJednostek.wierszeHistorii.first().innerText();
        const temat5013 = await zapiszXlsxTestowy(
          testInfo.outputPath('Temat5013.xlsx'),
          dane.temat5013.naglowki,
          dane.temat5013.wierszNaglowkow,
        );
        const mpkDict = await zapiszPlikLosowy(testInfo.outputPath('MPK_DICT.xls'), 1024);

        // Act
        await importJednostek.wskazPliki({ temat5013, mpkDict });
        await importJednostek.sprobujImportowac();

        // Assert
        await expect(importJednostek.komunikatZWzorcem(dane.wzorceKomunikatow.tylkoXlsx)).toBeVisible();
        const poProbie = await otworzImport(dashboardPage);
        await expect(poProbie.wierszeHistorii.first()).toHaveText(najnowszyPrzed);
      },
    );

    test(
      'TC-300 Plik większy niż 20 MB',
      {
        tag: ['@TC-300', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e],
        annotation: [
          ZALOZENIE_WALIDACJI,
          {
            type: 'uwaga',
            description: 'Typ „Brzegowy” – oczekiwany wynik negatywny. Poprawny xlsx dopełniony do 21 MB.',
          },
        ],
      },
      async ({ dashboardPage }, testInfo) => {
        // Arrange
        const importJednostek = await otworzImport(dashboardPage);
        const najnowszyPrzed = await importJednostek.wierszeHistorii.first().innerText();
        const temat5013 = await zapiszXlsxTestowy(
          testInfo.outputPath('Temat5013-21MB.xlsx'),
          dane.temat5013.naglowki,
          dane.temat5013.wierszNaglowkow,
          dane.rozmiarPonadLimitMb * MB,
        );
        const mpkDict = await zapiszXlsxTestowy(
          testInfo.outputPath('MPK_DICT.xlsx'),
          dane.mpkDict.naglowki,
          dane.mpkDict.wierszNaglowkow,
        );

        // Act
        await importJednostek.wskazPliki({ temat5013, mpkDict });
        await importJednostek.sprobujImportowac();

        // Assert
        await expect(importJednostek.komunikatZWzorcem(dane.wzorceKomunikatow.rozmiar)).toBeVisible();
        const poProbie = await otworzImport(dashboardPage);
        await expect(poProbie.wierszeHistorii.first()).toHaveText(najnowszyPrzed);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-301 Plik o rozmiarze dokładnie 20 MB',
      { tag: ['@TC-301', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e] },
      () => {
        // TODO [ZAŁOŻENIE]: `zapiszXlsxTestowy(…, 20 * MB)` + poprawny MPK_DICT – po udostępnieniu odtwarzalnego środowiska.
        test.fixme(true, IMPORT_NA_DEV);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-302 Opuszczenie ekranu w trakcie importu',
      { tag: ['@TC-302', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e] },
      () => {
        test.fixme(true, IMPORT_NA_DEV);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-303 Kolizja wartości między plikami',
      { tag: ['@TC-303', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      () => {
        test.fixme(true, `${IMPORT_NA_DEV} Wymaga też spreparowanej pary plików z kolizją nazwy.`);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-304 Nieznany kod słownika',
      { tag: ['@TC-304', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e] },
      () => {
        test.fixme(true, `${IMPORT_NA_DEV} Wymaga też pliku z kodem JO2 spoza słownika.`);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-305 Jednostka obecna w EWI, nieobecna w nowych plikach',
      { tag: ['@TC-305', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e] },
      () => {
        test.fixme(true, IMPORT_NA_DEV);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-306 Pobranie raportu importu i eksport kategorii',
      { tag: ['@TC-306', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      () => {
        // TODO [ZAŁOŻENIE]: raport importu z 13.11.2026 (`RaportImportuPage`) – „Pobierz raport” i eksport kategorii
        // „Nie zaimportowano”; przycisków nie widziano na dev – do weryfikacji w Playwright MCP.
        test.fixme(
          true,
          'Akcje „Pobierz raport” i eksportu kategorii niezweryfikowane na dev (raport importu – TS_12).',
        );
      },
    );

    for (const { region, litera } of dane.regionyHistoryczne) {
      test(
        `TC-307 Import jednostek z nieaktywnych regionów bez walidacji – region ${region}`,
        {
          tag: ['@TC-307', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@BR-NUM-09'],
          annotation: [
            { type: 'uwaga', description: 'Typ „Brzegowy” – oczekiwany wynik pozytywny (jednostki zaimportowane).' },
            {
              type: 'założenie',
              description:
                'Sprawdzane jednostki z importu 13.11.2026 (bez nowego importu): filtr Rejestru „Region” (tekst opcji niezweryfikowany) i karta pierwszej jednostki – MPK z historyczną literą i wypełniony O-ZSI. Brak w kategorii „z problemem danych” – niesprawdzany (raport bez wyszukiwania po MPK).',
            },
          ],
        },
        async ({ dashboardPage }) => {
          // Arrange
          const rejestr = await dashboardPage.otworzRejestrJednostek();
          await rejestr.filtry.ustaw({ region });

          // Act
          const karta = await rejestr.otworzKarte(0);

          // Assert
          await expect(karta.pole(EtykietaPola.MpkGlowny)).toHaveText(new RegExp(`^${litera}`));
          await expect(karta.pole(EtykietaPola.Ozsi)).not.toHaveText(/^(—|Nie występuje)?$/);
        },
      );
    }
  },
);

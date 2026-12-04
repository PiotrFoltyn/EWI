import { DO_AUTOMATYZACJI } from '../../src/data/blokady';
import { dataEwi } from '../../src/components/kalendarz.component';
import * as ts40Dane from '../../src/data/json/ts40-raporty-standardowe.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs40 } from '../../src/data/types/raporty.types';
import { expect, test } from '../../src/fixtures';
import { EtykietaPola } from '../../src/pages/karta-jednostki.page';
import { RaportStandardowy } from '../../src/pages/raporty.page';
import { czytajArkusz, wierszeDanych, zapiszPobranie } from '../../src/utils/excel';

const dane: DaneTs40 = ts40Dane;

// Rola pliku: Administrator; przypadki roli podstawowej – `dashboardRoli`.
test.use({ rola: Rola.Administrator });

test.describe.configure({ timeout: 240_000 });

const ZALOZENIE_PLIKOW = {
  type: 'założenie',
  description:
    'Pobierany ostatnio wygenerowany plik raportu („Pobierz” – bez „Generuj”, jak TS_10). Nagłówki: Temat 5013 – wiersz 4, MPK_DICT – wiersz 3 (wzorce TS_10).',
};

const BRAK_RAPORTU =
  'Dev 23.11.2026: ekran „Raporty” ma tylko Temat 5013, MPK_DICT, Plik zmian dla O-ZSI i raport ad hoc – brak raportu';

test.describe(
  'TS_40 – Raporty standardowe dostępne dla wszystkich ról',
  { tag: ['@TS_40', '@BR-RAP-01', '@BR-RAP-02', '@BR-RAP-03', '@BR-RAP-07', '@PO-25', '@KO-21'] },
  () => {
    test(
      'TC-281 Pobranie Temat 5013 na dziś przez Użytkownika podstawowego',
      {
        tag: [
          '@TC-281',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.smoke,
          TAGI.kwalifikacja.regresja,
        ],
        annotation: [
          ZALOZENIE_PLIKOW,
          {
            type: 'założenie',
            description:
              '„Stan na dzień” to na dev informacja tylko do odczytu (dziś). Specyfikacja liczby wierszy nieustalona – sprawdzane, że plik ma dane.',
          },
        ],
      },
      async ({ dashboardRoli }, testInfo) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const raporty = await uzytkownik.otworzRaporty();
        await expect(raporty.stanNaDzien).toContainText(dataEwi(new Date()));

        // Act
        const plik = await zapiszPobranie(await raporty.pobierz(RaportStandardowy.Temat5013), testInfo);

        // Assert
        await expect(raporty.wygenerowano(RaportStandardowy.Temat5013)).toHaveText(/\d{2}-\d{2}-\d{4} \d{2}:\d{2}/);
        const wiersze = wierszeDanych(await czytajArkusz(plik), dane.wierszNaglowkowTemat5013);
        expect(wiersze.length, 'wiersze danych').toBeGreaterThan(0);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-282 Raport na dzień przyszły zawiera zaplanowane zmiany',
      { tag: ['@TC-282', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      () => {
        // TODO [ZAŁOŻENIE]: po udostępnieniu wyboru „Stan na dzień” – zmiana nazwy z datą D (TS_22), pliki na D i na dziś.
        test.fixme(
          true,
          'Dev 23.11.2026: „Stan na dzień” jest tylko informacją (dziś) – nie da się pobrać pliku na dzień przyszły (PO-25; jak TS_10 / TC-52). Zmiany KOC blokuje też brak konta „Zgłaszający KOC/SJO/Pion”.',
        );
      },
    );

    test(
      'TC-283 Jednostka w likwidacji w raporcie jednostek działających',
      {
        tag: ['@TC-283', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@K-01'],
        annotation: [
          ZALOZENIE_PLIKOW,
          {
            type: 'założenie',
            description:
              'Oddział w likwidacji = pierwszy z filtra Rejestru (jak TS_08 / TC-38). Sprawdzany wiersz z jego MPK w pliku; komórki oddziału – do potwierdzenia (K-01).',
          },
        ],
      },
      async ({ dashboardPage }, testInfo) => {
        // Arrange
        const rejestr = await dashboardPage.otworzRejestrJednostek();
        await rejestr.filtry.ustaw(dane.filtryOddzialuWLikwidacji);
        const karta = await rejestr.otworzKarte(0);
        const mpk = (await karta.pole(EtykietaPola.MpkGlowny).innerText()).trim();
        const raporty = await dashboardPage.otworzRaporty();

        // Act
        const plik = await zapiszPobranie(await raporty.pobierz(RaportStandardowy.Temat5013), testInfo);

        // Assert
        const wiersze = wierszeDanych(await czytajArkusz(plik), dane.wierszNaglowkowTemat5013);
        expect(
          wiersze.some((wiersz) => wiersz[dane.kolumny.kodMpk] === mpk),
          `oddział w likwidacji ${mpk} w pliku`,
        ).toBe(true);
      },
    );

    test(
      'TC-284 Wartości neutralne NIP i PID w pliku',
      {
        tag: ['@TC-284', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: [
          ZALOZENIE_PLIKOW,
          {
            type: 'uwaga',
            description: 'Typ „Brzegowy” – oczekiwany wynik pozytywny (wartości neutralne zamiast pustych).',
          },
          {
            type: 'założenie',
            description:
              'Jednostki bez NIP / PID – wszystkie wiersze pliku: żaden nie ma pustego NIP ani „PID / CIF”, a wartości neutralne występują.',
          },
        ],
      },
      async ({ dashboardPage }, testInfo) => {
        // Arrange
        const raporty = await dashboardPage.otworzRaporty();

        // Act
        const plik = await zapiszPobranie(await raporty.pobierz(RaportStandardowy.MpkDict), testInfo);

        // Assert
        const wiersze = wierszeDanych(await czytajArkusz(plik), dane.wierszNaglowkowMpkDict);
        const { nip, pid } = dane.kolumny;
        expect(wiersze.filter((wiersz) => !wiersz[nip]).slice(0, 5), 'puste NIP').toEqual([]);
        expect(wiersze.filter((wiersz) => !wiersz[pid]).slice(0, 5), 'puste PID').toEqual([]);
        expect(
          wiersze.some((wiersz) => wiersz[nip] === dane.nipNeutralny),
          'NIP neutralny',
        ).toBe(true);
        expect(
          wiersze.some((wiersz) => wiersz[pid] === dane.pidNeutralny),
          'PID neutralny',
        ).toBe(true);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-285 Raport MPK kosztowe',
      { tag: ['@TC-285', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@P-47'] },
      () => {
        test.fixme(true, `${BRAK_RAPORTU} „MPK kosztowe” (BR-RAP-03).`);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-286 Raport numerów PS',
      { tag: ['@TC-286', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@P-47'] },
      () => {
        test.fixme(true, `${BRAK_RAPORTU} „Numery PS” (BR-RAP-03).`);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-287 Plik 14 – lista numerów PS do wykorzystania',
      { tag: ['@TC-287', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@BR-RAP-07'] },
      () => {
        test.fixme(true, `${BRAK_RAPORTU} „Plik 14” (BR-RAP-07).`);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-288 Raport nie zawiera jednostek przyszłych dla roli podstawowej',
      { tag: ['@TC-288', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, '@BR-BEZ-01'] },
      () => {
        // TODO [ZAŁOŻENIE]: JT z jutrzejszą datą utworzenia (utworzenie + parametryzacja + „Zakończ”), raport pobrany rolą podstawową bez tej JT.
        test.fixme(true, DO_AUTOMATYZACJI);
      },
    );

    test(
      'TC-289 Raport własny – data obowiązywania od późniejsza niż do',
      {
        tag: ['@TC-289', TAGI.priorytet.niski, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, '@BR-RAP-09'],
        annotation: {
          type: 'założenie',
          description:
            'Karta „Własny raport” Użytkownika podstawowego nie generuje raportu na dev (defekt, TS_11) – sprawdzana karta „Raport ad hoc” Administratora. Błąd zakresu = „Generuj raport” nieaktywny albo komunikat (treść nieustalona, P-04).',
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        const { dataOd, dataDo } = dane.tc289;
        const raporty = await dashboardPage.otworzRaporty();

        // Act
        await raporty.kalendarz(0).ustaw(new Date(`${dataOd}T12:00:00`));
        await raporty.kalendarz(1).ustaw(new Date(`${dataDo}T12:00:00`));

        // Assert
        await expect(raporty.przyciskGenerujAdHoc).toBeDisabled();
      },
    );
  },
);

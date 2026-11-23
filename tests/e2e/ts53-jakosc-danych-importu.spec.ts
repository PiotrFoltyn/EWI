import * as ts53Dane from '../../src/data/json/ts53-jakosc-danych-importu.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs53 } from '../../src/data/types/pola.types';
import { expect, test } from '../../src/fixtures';
import { EtykietaPola } from '../../src/pages/karta-jednostki.page';
import { KategoriaImportu } from '../../src/pages/raport-importu.page';
import { RaportStandardowy } from '../../src/pages/raporty.page';
import { czytajArkusz, wierszeDanych, zapiszPobranie } from '../../src/utils/excel';

const dane: DaneTs53 = ts53Dane;

test.use({ rola: Rola.Administrator });

const ZALOZENIE_IMPORTU = {
  type: 'założenie',
  description:
    'Bez nowego importu (P-49): sprawdzany stan po imporcie rzeczywistych plików z 13.11.2026 („Temat 5013 - 27 10 2026_MPK_ALNOVA.xlsx” + „MPK_DICT_2026-10-28.xlsx”, jak TS_12). Jednostki z przypadków – tylko odczyt.',
};

const SZCZEGOLY_IMPORTU =
  'Raport importu (`RaportImportuPage`) pokazuje kafelki kategorii – wyszukiwania wierszy z opisem problemu i polem nie stwierdzono (TS_12, dev 20.11.2026).';

test.describe(
  'TS_53 – Import rzeczywistych plików Temat 5013 i MPK_DICT – jakość danych',
  {
    tag: ['@TS_53', '@BR-DAN-01', '@BR-DAN-02', '@BR-DAN-03', '@BR-NUM-06', '@BR-NUM-09', '@KO-24.4', '@KO-24.5'],
    annotation: ZALOZENIE_IMPORTU,
  },
  () => {
    test(
      'TC-381 Jednostki zlikwidowane z MPK_DICT',
      {
        tag: [
          '@TC-381',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.regresja,
          '@P-66',
        ],
      },
      async ({ dashboardPage }) => {
        // Arrange
        const { mpk, status, dataLikwidacji } = dane.tc381;
        const rejestr = await dashboardPage.otworzRejestrJednostek();

        // Act
        const karta = await rejestr.otworzKarteJednostki(mpk);

        // Assert
        await expect(karta.znacznikiNaglowka.filter({ hasText: status })).toHaveCount(1);
        await expect(karta.pole(EtykietaPola.DataLikwidacji)).toHaveText(dataLikwidacji);
        await expect(karta.pole(EtykietaPola.MpkGlowny)).toHaveText(mpk);
      },
    );

    test(
      'TC-382 Znacznik _likw bez daty likwidacji',
      {
        tag: ['@TC-382', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, '@P-66'],
        annotation: {
          type: 'założenie',
          description: `3 284 wiersze „_likw” bez daty + 21 z datą bez znacznika ≤ licznik kategorii „Zaimportowano z problemem danych”. ${SZCZEGOLY_IMPORTU} Opis niespójności – niesprawdzany.`,
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        const importJednostek = await (await dashboardPage.otworzZarzadzanie()).otworzImport();
        const wiersz = importJednostek.wierszImportu(dane.plikTemat5013, dane.plikMpkDict);

        // Act
        const raport = await importJednostek.otworzRaport(wiersz);

        // Assert
        expect(await raport.licznik(KategoriaImportu.ZProblememDanych)).toBeGreaterThanOrEqual(
          dane.tc382.minimalnieZProblemem,
        );
      },
    );

    test(
      'TC-383 Wartości #N/A traktowane jako puste',
      {
        tag: [
          '@TC-383',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.regresja,
          '@P-66',
        ],
        annotation: {
          type: 'uwaga',
          description: 'Typ „Brzegowy” – oczekiwany wynik pozytywny. Pliki generowane – TS_40 / TC-284.',
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        const { mpk, brakWartosci, nipNeutralny } = dane.tc383;
        const rejestr = await dashboardPage.otworzRejestrJednostek();

        // Act
        const karta = await rejestr.otworzKarteJednostki(mpk);

        // Assert
        await expect(karta.page.getByRole('main')).not.toContainText(brakWartosci);
        await expect(karta.pole('NIP')).toHaveText(new RegExp(`^(${nipNeutralny}|—|Nie występuje|Nie dotyczy)$`));
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-384 PS zapisany bez wiodących zer',
      { tag: ['@TC-384', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@P-67'] },
      () => {
        // TODO [ZAŁOŻENIE]: MPK jednostki z 3-cyfrowym PS w Temat 5013 – do wskazania z profilu pliku; P-67 otwarte.
        test.fixme(
          true,
          'Typ brzegowy. Przypadek nie wskazuje jednostki z 3-cyfrowym PS, a P-67 (uzupełnianie do 4 cyfr) jest otwarte.',
        );
      },
    );

    test(
      'TC-385 Jednostki obecne tylko w jednym pliku',
      {
        tag: ['@TC-385', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: [
          { type: 'uwaga', description: 'Typ „Brzegowy” – oczekiwany wynik pozytywny.' },
          {
            type: 'założenie',
            description: `Reguła BR-DAN-02 wg TS_12 / TC-65: jednostki tylko z jednego pliku są zaimportowane (wliczone do 42 111). ${SZCZEGOLY_IMPORTU} Źródło (plik) – niesprawdzane.`,
          },
        ],
      },
      async ({ dashboardPage }) => {
        // Arrange
        const rejestr = await dashboardPage.otworzRejestrJednostek();

        for (const mpk of dane.tc385.mpk) {
          // Act
          await rejestr.wyszukaj(mpk);

          // Assert
          await expect(rejestr.tabela.wierszeZMpk(mpk), mpk).toHaveCount(1);
        }
      },
    );

    test(
      'TC-386 Dane historyczne niezgodne z obecnymi walidacjami',
      {
        tag: ['@TC-386', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@BR-NUM-09'],
        annotation: {
          type: 'uwaga',
          description: `Typ „Brzegowy” – oczekiwany wynik pozytywny. ${SZCZEGOLY_IMPORTU} Brak w kategorii „z problemem danych” – niesprawdzany.`,
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        const { mpkDlugiejNazwy, limitNazwyDlugiej, mpkZCudzyslowem } = dane.tc386;
        const rejestr = await dashboardPage.otworzRejestrJednostek();

        // Act
        const karta = await rejestr.otworzKarteJednostki(mpkDlugiejNazwy);

        // Assert
        await expect(karta.pole(EtykietaPola.NazwaDluga)).toHaveText(new RegExp(`^.{${limitNazwyDlugiej + 1},}$`));
        await karta.wrocDoWynikow();
        const kartaZCudzyslowem = await rejestr.otworzKarteJednostki(mpkZCudzyslowem);
        await expect(kartaZCudzyslowem.nazwaWNaglowku).toHaveText(/["„”]/);
      },
    );

    test(
      'TC-387 Pierwszy znak O-ZSI różny od MPK w danych historycznych',
      {
        tag: ['@TC-387', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@P-43'],
        annotation: {
          type: 'uwaga',
          description: 'Typ „Brzegowy” – oczekiwany wynik pozytywny (walidacja P-43 nie dotyczy importu).',
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        const { mpk, ozsi } = dane.tc387;
        const rejestr = await dashboardPage.otworzRejestrJednostek();

        // Act
        const karta = await rejestr.otworzKarteJednostki(mpk);

        // Assert
        await expect(karta.pole(EtykietaPola.Ozsi)).toHaveText(ozsi);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-388 Błędna data likwidacji w źródle',
      { tag: ['@TC-388', TAGI.priorytet.niski, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e] },
      () => {
        test.fixme(true, SZCZEGOLY_IMPORTU);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-389 MPK o nietypowej długości',
      { tag: ['@TC-389', TAGI.priorytet.niski, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e] },
      () => {
        test.fixme(true, SZCZEGOLY_IMPORTU);
      },
    );

    test(
      'TC-390 Mapowanie wartości TYP na słownik typów',
      {
        tag: [
          '@TC-390',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.regresja,
          '@P-69',
        ],
        annotation: {
          type: 'założenie',
          description:
            'Liczby z przypadku = stan po migracji; testy zmieniające jednostki na dev (np. likwidacja JT – TS_22 / TC-159) przesuwają je – asercje miękkie (`expect.soft`). Kategoria „nieznane kody słowników” – niesprawdzana (raport bez wyszukiwania).',
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        const rejestr = await dashboardPage.otworzRejestrJednostek();

        for (const { typJednostki, liczba } of dane.tc390) {
          // Act
          await rejestr.filtry.ustaw({ typJednostki, status: dane.statusAktywna });

          // Assert
          await expect.soft(rejestr.licznikWynikow, typJednostki).toHaveText(new RegExp(` z ${liczba}$`));
        }
      },
    );

    test(
      'TC-391 Pole Wartość zgodne ze źródłem',
      {
        tag: ['@TC-391', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: {
          type: 'założenie',
          description:
            'Karta jednostki nie pokazuje pola „Wartość” – sprawdzany ostatnio wygenerowany MPK_DICT (kolumna WARTOSC, wiersz z „Kod jednostki MPK” = 90000000).',
        },
      },
      async ({ dashboardPage }, testInfo) => {
        // Arrange
        const { mpk, wartosc } = dane.tc391;
        const raporty = await dashboardPage.otworzRaporty();

        // Act
        const plik = await zapiszPobranie(await raporty.pobierz(RaportStandardowy.MpkDict), testInfo);

        // Assert
        const wiersze = wierszeDanych(await czytajArkusz(plik), dane.wierszNaglowkowMpkDict);
        const wiersz = wiersze.find((w) => w[dane.kolumny.kodMpk] === mpk);
        expect(wiersz, `wiersz ${mpk} w MPK_DICT`).toBeDefined();
        expect(wiersz?.[dane.kolumny.wartosc]).toBe(wartosc);
      },
    );
  },
);

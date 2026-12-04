import { DO_AUTOMATYZACJI } from '../../src/data/blokady';
import * as ts54Dane from '../../src/data/json/ts54-odtworzenie-plikow.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs54 } from '../../src/data/types/pola.types';
import { expect, test } from '../../src/fixtures';
import { EtykietaPola } from '../../src/pages/karta-jednostki.page';
import { RaportStandardowy } from '../../src/pages/raporty.page';
import { czytajArkusz, wierszeDanych, zapiszPobranie } from '../../src/utils/excel';

const dane: DaneTs54 = ts54Dane;

test.use({ rola: Rola.Administrator });

test.describe.configure({ timeout: 240_000 });

const DEV_ZMIENIONY_PO_MIGRACJI =
  'Warunek „brak zmian w EWI po imporcie” nie jest spełniony na dev – testy zmieniają i likwidują jednostki (TS_22, TS_37, TS_39 …). Porównanie 1:1 z plikami źródłowymi (folder Documentation) – na środowisku tuż po migracji; „Stan na dzień” 27.10.2026 niedostępny (TS_40 / TC-282).';

test.describe(
  'TS_54 – Odtworzenie plików Temat 5013 i MPK_DICT z danych EWI',
  { tag: ['@TS_54', '@BR-RAP-01', '@BR-RAP-02', '@KO-21.1', '@KO-21.3'] },
  () => {
    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-392 Temat 5013 z EWI identyczny ze źródłem po migracji',
      { tag: ['@TC-392', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      () => {
        // TODO [ZAŁOŻENIE]: ścieżka plików źródłowych w zmiennej środowiskowej (np. EWI_PLIKI_ZRODLOWE) i porównanie po MPK
        // (`czytajArkusz` / `wierszeDanych`) – po przygotowaniu środowiska bez zmian.
        test.fixme(true, DEV_ZMIENIONY_PO_MIGRACJI);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-393 MPK_DICT z EWI identyczny ze źródłem po migracji',
      { tag: ['@TC-393', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      () => {
        test.fixme(true, DEV_ZMIENIONY_PO_MIGRACJI);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-394 Plik po zmianie w EWI różni się tylko o zmienioną jednostkę',
      { tag: ['@TC-394', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e] },
      () => {
        test.fixme(true, `${DEV_ZMIENIONY_PO_MIGRACJI} Różnic jest więcej niż jedna zmieniona jednostka.`);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-395 Nowa jednostka w pliku w układzie wzorca',
      { tag: ['@TC-395', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      () => {
        // TODO [ZAŁOŻENIE]: JT utworzona i zakończona w EWI, wygenerowany plik zawiera jej wiersz w układzie wzorca.
        test.fixme(true, DO_AUTOMATYZACJI);
      },
    );

    test(
      'TC-396 Zlikwidowana jednostka w MPK_DICT po likwidacji w EWI',
      {
        tag: [
          '@TC-396',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.regresja,
          '@P-66',
        ],
        annotation: {
          type: 'założenie',
          description:
            'Zlikwidowana JT = pierwsza z filtra Rejestru „Zlikwidowana” (likwidacja w EWI – TS_22 / TC-159 – albo z migracji). Pliki: ostatnio wygenerowane MPK_DICT i Temat 5013 („Pobierz”). Data likwidacji porównywana z kartą (format pliku RRRR-MM-DD lub DD.MM.RRRR).',
        },
      },
      async ({ dashboardPage }, testInfo) => {
        // Arrange
        const rejestr = await dashboardPage.otworzRejestrJednostek();
        await rejestr.filtry.ustaw(dane.filtryZlikwidowanejJt);
        const karta = await rejestr.otworzKarte(0);
        const mpk = (await karta.pole(EtykietaPola.MpkGlowny).innerText()).trim();
        const [dzien, miesiac, rok] = (await karta.pole(EtykietaPola.DataLikwidacji).innerText()).trim().split('.');
        const raporty = await dashboardPage.otworzRaporty();

        // Act
        const mpkDict = await zapiszPobranie(await raporty.pobierz(RaportStandardowy.MpkDict), testInfo);
        const temat5013 = await zapiszPobranie(await raporty.pobierz(RaportStandardowy.Temat5013), testInfo);

        // Assert
        const { kodMpk, kodSp, dataLikwidacji } = dane.kolumny;
        const wierszMpkDict = wierszeDanych(await czytajArkusz(mpkDict), dane.wierszNaglowkowMpkDict).find(
          (wiersz) => wiersz[kodSp] === mpk,
        );
        expect(wierszMpkDict, `wiersz ${mpk} w MPK_DICT`).toBeDefined();
        expect(wierszMpkDict?.[kodMpk]).toBe(dane.znacznikLikwidacji);
        expect(wierszMpkDict?.[dataLikwidacji]).toMatch(
          new RegExp(`^(${rok}-${miesiac}-${dzien}|${dzien}\\.${miesiac}\\.${rok})`),
        );
        const wierszeTemat5013 = wierszeDanych(await czytajArkusz(temat5013), dane.wierszNaglowkowTemat5013);
        expect(
          wierszeTemat5013.filter((wiersz) => wiersz[kodMpk] === mpk),
          `${mpk} w Temat 5013`,
        ).toHaveLength(0);
      },
    );
  },
);

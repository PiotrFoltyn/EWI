import { DO_AUTOMATYZACJI } from '../../src/data/blokady';
import { KolumnaJednostki } from '../../src/components/tabela-jednostek.component';
import * as ts48Dane from '../../src/data/json/ts48-rejestr-lista-filtry.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs48 } from '../../src/data/types/rejestr-jednostek.types';
import { expect, test } from '../../src/fixtures';
import { escapujRegex } from '../../src/utils/wzorce';

const dane: DaneTs48 = ts48Dane;

// Administrator – scenariusz nie sprawdza uprawnień (zasada: domyślnie konto Administratora, P-38).
test.use({ rola: Rola.Administrator });

const BRAK_FILTRA =
  'Dev 23.11.2026: panel „Filtry” Rejestru ma „Ilość wierszy na stronie”, „Status”, „Typ jednostki”, „Region”, „Rodzaj MPK”, „Pion” – brak filtra';

test.describe(
  'TS_48 – Rejestr jednostek – lista, filtry i paginacja wg makiet 27.10',
  { tag: ['@TS_48', '@BR-KAT-01', '@BR-NUM-06', '@KO-16.6', '@KO-17'] },
  () => {
    test(
      'TC-337 Domyślny zakres rejestru',
      {
        tag: [
          '@TC-337',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.smoke,
          TAGI.kwalifikacja.regresja,
        ],
        annotation: {
          type: 'założenie',
          description:
            'Lista bez filtrów obejmuje jednostki zlikwidowane = łączna liczba wyników większa niż przy filtrze „Aktywna”, a filtr „Zlikwidowana” daje wiersze z oznaczeniem statusu (pierwsza strona bez filtrów może zawierać tylko aktywne).',
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        const rejestr = await dashboardPage.otworzRejestrJednostek();

        // Act
        const wszystkie = await rejestr.lacznaLiczbaWynikow();

        // Assert
        await rejestr.filtry.ustaw({ status: dane.statusAktywna });
        await expect.poll(() => rejestr.lacznaLiczbaWynikow()).toBeLessThan(wszystkie);
        await rejestr.filtry.ustaw({ status: dane.statusZlikwidowana });
        await expect(rejestr.tabela.komorka(rejestr.tabela.wiersze.first(), KolumnaJednostki.Status)).toHaveText(
          dane.statusZlikwidowana,
        );
      },
    );

    test(
      'TC-338 Paginacja listy',
      {
        tag: ['@TC-338', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: [
          { type: 'uwaga', description: 'Typ „Brzegowy” – oczekiwany wynik pozytywny.' },
          {
            type: 'założenie',
            description:
              'Zmiana liczby wierszy przez „Ilość wierszy na stronie” w panelu „Filtry” – opcja „20” zamiast „25” z przypadku (opcje jak w kolejce dashboardu: 10 / 20 / 50, niezweryfikowane w Rejestrze).',
          },
        ],
      },
      async ({ dashboardPage }) => {
        // Arrange
        const rejestr = await dashboardPage.otworzRejestrJednostek();
        const lacznie = await rejestr.lacznaLiczbaWynikow();
        await expect(rejestr.tabela.wiersze).toHaveCount(dane.wierszyDomyslnie);
        await expect(rejestr.licznikWynikow).toHaveText(`1–${dane.wierszyDomyslnie} z ${lacznie}`);

        // Act
        await rejestr.przejdzNaNastepnaStrone();

        // Assert
        await expect(rejestr.licznikWynikow).toHaveText(
          `${dane.wierszyDomyslnie + 1}–${2 * dane.wierszyDomyslnie} z ${lacznie}`,
        );
        await rejestr.filtry.ustaw({ iloscWierszy: dane.wierszyPoZmianie });
        await expect(rejestr.tabela.wiersze).toHaveCount(Number(dane.wierszyPoZmianie));
        await expect(rejestr.licznikWynikow).toHaveText(new RegExp(`^1–${dane.wierszyPoZmianie} z ${lacznie}$`));
      },
    );

    test(
      'TC-339 Filtr tylko aktywne',
      {
        tag: ['@TC-339', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: {
          type: 'założenie',
          description:
            'Dev 23.11.2026: brak pola „tylko aktywne” – filtr „Status: Aktywna”. Sprawdzana pierwsza strona wyników.',
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        const rejestr = await dashboardPage.otworzRejestrJednostek();
        const wszystkie = await rejestr.lacznaLiczbaWynikow();

        // Act
        await rejestr.filtry.ustaw({ status: dane.statusAktywna });

        // Assert
        await expect.poll(() => rejestr.lacznaLiczbaWynikow()).toBeLessThan(wszystkie);
        await expect(rejestr.tabela.wiersze.first()).toBeVisible();
        await expect(rejestr.tabela.wierszeBezWartosci(KolumnaJednostki.Status, dane.statusAktywna)).toHaveCount(0);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-340 Filtr daty obowiązywania',
      { tag: ['@TC-340', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e] },
      () => {
        test.fixme(true, `${BRAK_FILTRA} daty obowiązywania ([FIG] 27.10).`);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-341 Filtr regionu O-ZSI',
      { tag: ['@TC-341', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e] },
      () => {
        test.fixme(true, `${BRAK_FILTRA} regionu O-ZSI ([FIG] 27.10).`);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-342 Filtr numeru regionu HD',
      { tag: ['@TC-342', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e] },
      () => {
        test.fixme(true, `${BRAK_FILTRA} numeru regionu HD ([FIG] 27.10).`);
      },
    );

    test(
      'TC-343 Wyszukiwanie po nazwie krótkiej',
      {
        tag: ['@TC-343', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@P-03'],
        annotation: {
          type: 'założenie',
          description:
            'KOC o nazwie krótkiej „DKP” z przypadku – istnienie na dev niezweryfikowane. Wynik: co najmniej jeden wiersz, a każdy wiersz pierwszej strony zawiera frazę w nazwie pełnej lub krótkiej (bez rozróżniania wielkości liter, P-03).',
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        const rejestr = await dashboardPage.otworzRejestrJednostek();

        // Act
        await rejestr.wyszukaj(dane.nazwaKrotka);

        // Assert
        const wzorzec = new RegExp(escapujRegex(dane.nazwaKrotka), 'i');
        await expect(rejestr.tabela.wiersze.first()).toBeVisible();
        await expect(rejestr.tabela.wierszeBez(wzorzec)).toHaveCount(0);
        await expect(
          rejestr.tabela.wiersze.filter({
            has: rejestr.page.getByRole('gridcell', { name: dane.nazwaKrotka, exact: true }),
          }),
        ).not.toHaveCount(0);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-344 Wyszukiwanie po PS w formacie 6 cyfr',
      { tag: ['@TC-344', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@BR-NUM-06'] },
      () => {
        // TODO [ZAŁOŻENIE]: JT z 6-cyfrowym PS (utworzenie + parametryzacja, TS_36 / TC-258) i wyszukanie w Rejestrze po PS.
        test.fixme(true, DO_AUTOMATYZACJI);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-345 Rozwijanie rekordów jednostki przez administratora',
      { tag: ['@TC-345', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@PO-26'] },
      () => {
        test.fixme(
          true,
          'Dev 23.11.2026: wiersze Rejestru nie mają rozwijania (tylko „Podgląd”) – rekordy 00 / 97 są w tabeli komórek MPK na karcie (TS_04).',
        );
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-346 Eksport wyników wyszukiwania przez administratora',
      { tag: ['@TC-346', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@KO-21.5'] },
      () => {
        test.fixme(true, 'Dev 23.11.2026: Rejestr nie ma eksportu wyników (tylko wyszukiwarka, filtry i „Podgląd”).');
      },
    );
  },
);

// Przypadki TS_51 zależne od P-38 – Administrator nie otwiera formularzy utworzenia KOC/SJO/Pion (ustalenie 01.12.2026:
// przyjęte jako stała cecha aplikacji, nie defekt). Folder `tests/zablokowane-p38` jest poza biegiem testów (`testMatch`
// w playwright.config.ts). Pozostałe przypadki TS_51: `tests/e2e/ts51-zgodnosc-formularzy.spec.ts`.
import { OdpowiedzJednostekWewnetrznych } from '../../src/components/jednostki-wewnetrzne.component';
import { DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION } from '../../src/data/blokady';
import * as ts51Dane from '../../src/data/json/ts51-zgodnosc-formularzy.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs51 } from '../../src/data/types/pola.types';
import { expect, test } from '../../src/fixtures';
import { escapujRegex } from '../../src/utils/wzorce';

const dane: DaneTs51 = ts51Dane;

// Administrator – scenariusz nie sprawdza uprawnień (zasada: domyślnie konto Administratora, P-38).
test.use({ rola: Rola.Administrator });

test.describe.configure({ timeout: 180_000 });

const ZALOZENIE_PROCESU = {
  type: 'założenie',
  description:
    'P-70 (20.11): zgłoszenie zaczyna „+ Nowe zgłoszenie” i wybór rodzaju. Dev 23.11.2026: opcje „Utworzenie” / „Zmiana” / „Likwidacja” (w przypadkach „Dodanie”), typ JT podstawiony z formularza; KOC / SJO / Pion – kafelki „Nowe zgłoszenie – <typ>” ([ZAŁOŻENIE]; Administrator ich nie ma – defekt P-38).',
};

test.describe(
  'TS_51 – Zgodność formularzy zgłoszeń z plikiem pól',
  {
    tag: ['@TS_51', '@BR-ZGL-02', '@BR-PAR-02', '@BR-PAR-04', '@KO-1.2', '@KO-1.3', '@PO-10'],
    annotation: ZALOZENIE_PROCESU,
  },
  () => {
    test(
      'TC-362 Pola formularza dodania KOC',
      { tag: ['@TC-362', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardRoli }) => {
        test.fixme(true, DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION);

        // Arrange
        const zglaszajacy = await dashboardRoli(Rola.Administrator);
        const formularz = await zglaszajacy.otworzFormularzUtworzeniaTypu(dane.typKoc.kafelek);

        // Act
        await formularz.jednostkiWewnetrzne.odpowiedz(OdpowiedzJednostekWewnetrznych.Tak);

        // Assert
        await expect(formularz.typJednostki.getByRole('option', { selected: true })).toHaveText(dane.typKoc.typ);
        await expect(formularz.ewidencjaKosztowTak).toHaveCount(0);
        for (const pytanie of dane.pytaniaJednostkiWewnetrznej) {
          await expect(
            formularz.page
              .getByRole('main')
              .getByText(new RegExp(escapujRegex(pytanie)))
              .first(),
          ).toBeVisible();
        }
      },
    );

    for (const { id, nazwa, typ, priorytet, regresja, polaStruktury } of [
      {
        id: 'TC-363',
        nazwa: 'Pola formularza dodania SJO',
        typ: dane.typSjo,
        priorytet: TAGI.priorytet.sredni,
        regresja: false,
        polaStruktury: 1,
      },
      {
        id: 'TC-364',
        nazwa: 'Pola formularza dodania Pionu',
        typ: dane.typPion,
        priorytet: TAGI.priorytet.wysoki,
        regresja: true,
        polaStruktury: 0,
      },
    ]) {
      test(
        `${id} ${nazwa}`,
        {
          tag: [
            `@${id}`,
            priorytet,
            TAGI.rodzaj.pozytywny,
            TAGI.warstwa.e2e,
            regresja ? TAGI.kwalifikacja.regresja : TAGI.warstwa.e2e,
          ],
          annotation: {
            type: 'założenie',
            description:
              'SJO: pola jak KOC (pytanie o jednostki wewnętrzne obecne). Pion: bez pola „Pion” i bez pytania (P-41).',
          },
        },
        async ({ dashboardRoli }) => {
          test.fixme(true, DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION);

          // Arrange
          const zglaszajacy = await dashboardRoli(Rola.Administrator);

          // Act
          const formularz = await zglaszajacy.otworzFormularzUtworzeniaTypu(typ.kafelek);

          // Assert
          await expect(formularz.typJednostki.getByRole('option', { selected: true })).toHaveText(typ.typ);
          await expect(formularz.pion).toHaveCount(polaStruktury);
          await expect(formularz.jednostkiWewnetrzne.pytanie).toHaveCount(polaStruktury);
          await expect(formularz.nazwaPelna).toBeVisible();
          await expect(formularz.obszar).toBeVisible();
        },
      );
    }

    test(
      'TC-370 Nazwa długa 41 znaków przy dodaniu KOC',
      { tag: ['@TC-370', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, '@BR-PAR-04'] },
      async ({ dashboardRoli }) => {
        test.fixme(true, DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION);

        // Arrange
        expect(dane.nazwaDluga41Znakow).toHaveLength(dane.limitNazwyDlugiej + 1);
        const zglaszajacy = await dashboardRoli(Rola.Administrator);
        const formularz = await zglaszajacy.otworzFormularzUtworzeniaTypu(dane.typKoc.kafelek);

        // Act
        await formularz.nazwaDluga.pressSequentially(dane.nazwaDluga41Znakow);

        // Assert
        await expect(formularz.nazwaDluga).toHaveValue(dane.nazwaDluga41Znakow.slice(0, dane.limitNazwyDlugiej));
      },
    );
  },
);

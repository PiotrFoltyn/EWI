// Przypadki TS_52 zależne od P-38 – Administrator nie zgłasza utworzenia Pionu (ustalenie 01.12.2026: przyjęte jako stała
// cecha aplikacji, nie defekt). Folder `tests/zablokowane-p38` jest poza biegiem testów (`testMatch` w
// playwright.config.ts). Pozostałe przypadki TS_52: `tests/e2e/ts52-pola-parametryzacji.spec.ts`.
import { DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION } from '../../src/data/blokady';
import * as ts52Dane from '../../src/data/json/ts52-pola-parametryzacji.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs52 } from '../../src/data/types/pola.types';
import { expect, test } from '../../src/fixtures';
import { przejmij, zlozUtworzenieTypu } from '../../src/flows/obieg-zgloszenia.flow';
import { PoleParametryzacji } from '../../src/pages/parametryzacja.page';

const dane: DaneTs52 = ts52Dane;

test.use({ rola: Rola.Administrator });

test.describe.configure({ timeout: 240_000 });

test.describe(
  'TS_52 – Pola podstawiane i wyliczane na ekranie parametryzacji wg pliku pól',
  {
    tag: ['@TS_52', '@BR-PAR-01', '@BR-NUM-08', '@BR-NUM-10', '@KO-6', '@KO-9', '@KO-10', '@KO-11', '@PO-10'],
  },
  () => {
    test(
      'TC-374 Wartości stałe Pionu',
      { tag: ['@TC-374', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION);

        // Arrange
        const stale = dane.tc374;
        const zglaszajacy = await dashboardRoli(Rola.Administrator);
        const { adres } = await zlozUtworzenieTypu(
          zglaszajacy,
          stale.typKafelka,
          dane.nowaJednostka,
          zgloszeniaDoWycofania,
          'TC-374',
          false,
        );
        const podglad = await przejmij(dashboardPage, adres);
        await podglad.zaakceptujUtworzenie();

        // Act
        const parametryzacja = await podglad.otworzParametryzacje();

        // Assert
        await expect(parametryzacja.pole(PoleParametryzacji.PsJednostkiNadrzednej)).toHaveValue(stale.psNadrzednej);
        await expect(parametryzacja.pole(PoleParametryzacji.OzsiNadrzednej)).toHaveValue(stale.ozsiNadrzednej);
        await expect(parametryzacja.pole(PoleParametryzacji.KodRegionu).locator('option:checked')).toHaveText(/^Y\b/);
        await expect(parametryzacja.pole(PoleParametryzacji.RegionOzsi)).toHaveValue(stale.regionOzsi);
        await expect(parametryzacja.pole(PoleParametryzacji.NumerRegionu).locator('option:checked')).toHaveText(
          stale.numerRegionu,
        );
        await expect(parametryzacja.pole(PoleParametryzacji.RodzajMpk).locator('option:checked')).toHaveText(/^W\b/);
        await expect(parametryzacja.pole(PoleParametryzacji.NumerRozliczeniowy).locator('option:checked')).toHaveText(
          stale.numerRozliczeniowy,
        );
      },
    );
  },
);

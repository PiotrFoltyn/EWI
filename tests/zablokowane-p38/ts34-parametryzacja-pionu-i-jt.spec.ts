// Przypadki TS_34 zależne od P-38 – Administrator nie zgłasza utworzenia Pionu (ustalenie 01.12.2026: przyjęte jako stała
// cecha aplikacji, nie defekt). Folder `tests/zablokowane-p38` jest poza biegiem testów (`testMatch` w
// playwright.config.ts). Pozostałe przypadki TS_34 (JT): `tests/e2e/ts34-parametryzacja-pionu-i-jt.spec.ts`.
import { DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION, DEFEKT_ZAPISU_PARAMETRYZACJI } from '../../src/data/blokady';
import { zbudujNumeryTestowe } from '../../src/data/builders/zgloszenie.builder';
import * as ts34Dane from '../../src/data/json/ts34-parametryzacja-pionu-i-jt.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs34 } from '../../src/data/types/parametryzacja.types';
import { expect, test } from '../../src/fixtures';
import {
  przejmijIOtworzParametryzacje,
  sparametryzujIZakoncz,
  zlozUtworzenieTypu,
} from '../../src/flows/obieg-zgloszenia.flow';
import { KolumnaHistorii } from '../../src/pages/karta-jednostki.page';
import { PoleParametryzacji } from '../../src/pages/parametryzacja.page';

const dane: DaneTs34 = ts34Dane;

// Administrator (P-38): parametryzuje, zgłasza JT i Pion oraz akceptuje koszty (Pion i koszty zablokowane defektami).
test.use({ rola: Rola.Administrator });

test.describe.configure({ mode: 'default', timeout: 300_000 });

const ZALOZENIE_PARAMETRYZACJI = {
  type: 'założenie',
  description:
    'Ekran parametryzacji JT sprawdzony na dev (23.11.2026): JO1 „Y” + 3 znaki, JO2 „00”, rodzaj MPK do wyboru („E - Projektowanie” domyślnie, „H - Pomocnicze MPK”, „W - Administracja”), numer rozliczeniowy 10200003 / 10201068. Zapis i „Zakończ” niezweryfikowane (pola zablokowane, np. „Region O-ZSI”, też oznaczone jako wymagane). Numery testowe z buildera – zakończenie tworzy jednostki na dev.',
};

test.describe(
  'TS_34 – Parametryzacja i zakończenie utworzenia Pionu i jednostki technicznej',
  {
    tag: ['@TS_34', '@BR-PAR-01', '@BR-NUM-10', '@KO-9', '@KO-10', '@KO-11'],
    annotation: ZALOZENIE_PARAMETRYZACJI,
  },
  () => {
    test(
      'TC-244 Parametry Pionu',
      { tag: ['@TC-244', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION);

        // Arrange
        const zglaszajacy = await dashboardRoli(Rola.Administrator);
        const { adres } = await zlozUtworzenieTypu(
          zglaszajacy,
          dane.typPion,
          dane.nowaJednostka,
          zgloszeniaDoWycofania,
          'TC-244',
          false,
        );

        // Act
        const parametryzacja = await przejmijIOtworzParametryzacje(dashboardPage, adres);

        // Assert
        await expect(parametryzacja.literaJo1()).toHaveText(dane.literaY);
        await expect(parametryzacja.pole(PoleParametryzacji.Jo2)).toHaveValue(dane.jo2Pionu);
        await expect(parametryzacja.pole(PoleParametryzacji.Jo3)).toHaveValue(dane.jo3);
        await expect(parametryzacja.naglowekStatystycznej).toHaveCount(0);
        await expect(parametryzacja.pole(PoleParametryzacji.PsJednostkiNadrzednej)).toHaveValue(dane.psNadrzednejPionu);
        await expect(parametryzacja.pole(PoleParametryzacji.NumerRozliczeniowy).locator('option:checked')).toHaveText(
          dane.numerRozliczeniowyPionu,
        );
      },
    );

    test(
      'TC-245 Zakończenie utworzenia Pionu',
      { tag: ['@TC-245', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);

        test.fixme(true, DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION);

        // Arrange
        const zglaszajacy = await dashboardRoli(Rola.Administrator);
        const { adres } = await zlozUtworzenieTypu(
          zglaszajacy,
          dane.typPion,
          dane.nowaJednostka,
          zgloszeniaDoWycofania,
          'TC-245',
          false,
        );
        const parametryzacja = await przejmijIOtworzParametryzacje(dashboardPage, adres);
        const { jo1, ozsi } = zbudujNumeryTestowe();
        const mpk = `${dane.literaY}${jo1}${dane.jo2Pionu}${dane.jo3}`;

        // Act
        await sparametryzujIZakoncz(parametryzacja, { jo1, ozsi });

        // Assert
        const karta = await (await dashboardPage.otworzRejestrJednostek()).otworzKarteJednostki(mpk);
        await expect(karta.znacznikiNaglowka.filter({ hasText: dane.statusAktywna })).toHaveCount(1);
        await expect(karta.wierszKomorkiMpk(`${dane.literaY}${jo1}${dane.jo2Statystyczny}${dane.jo3}`)).toHaveCount(0);
        await expect(karta.kolumnaHistorii(KolumnaHistorii.RodzajZmiany).first()).toHaveText(
          dane.rodzajHistoriiUtworzenie,
        );
      },
    );
  },
);

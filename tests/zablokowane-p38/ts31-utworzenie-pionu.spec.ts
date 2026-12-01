import { DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION } from '../../src/data/blokady';
import { zbudujDaneUtworzenia } from '../../src/data/builders/zgloszenie.builder';
import * as ts31Dane from '../../src/data/json/ts31-utworzenie-pionu.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs31 } from '../../src/data/types/parametryzacja.types';
import { expect, test } from '../../src/fixtures';
import { StatusZgloszenia } from '../../src/pages/podglad-zgloszenia.page';

const dane: DaneTs31 = ts31Dane;

// Administrator – scenariusz nie sprawdza uprawnień (zasada: domyślnie konto Administratora, P-38).
test.use({ rola: Rola.Administrator });

test.describe.configure({ timeout: 180_000 });

const ZALOZENIE_FORMULARZA = {
  type: 'założenie',
  description:
    'Formularz Pionu niezweryfikowany na dev (Administrator nie zgłasza utworzenia Pionu – defekt P-38): pola jak formularz JT (23.11.2026), bez pytania o jednostki wewnętrzne i sekcji kosztów (P-41 – wg [FIG]). Kafelek „Nowe zgłoszenie – Pion” ([ZAŁOŻENIE]). Zarejestrowane zgłoszenia wycofuje `zgloszeniaDoWycofania`.',
};

test.describe('TS_31 – Zgłoszenie utworzenia Pionu', { tag: ['@TS_31', '@BR-ZGL-01', '@BR-ZGL-09', '@KO-1'] }, () => {
  test.fixme(true, DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION);

  test(
    'TC-223 Utworzenie Pionu',
    {
      tag: [
        '@TC-223',
        TAGI.priorytet.wysoki,
        TAGI.rodzaj.pozytywny,
        TAGI.warstwa.e2e,
        TAGI.kwalifikacja.smoke,
        TAGI.kwalifikacja.regresja,
        '@P-41',
      ],
      annotation: ZALOZENIE_FORMULARZA,
    },
    async ({ dashboardPage, zgloszeniaDoWycofania }) => {
      // Arrange
      const { jednostka, uzasadnienie } = zbudujDaneUtworzenia('TC-223', dane.nowaJednostka);
      const formularz = await dashboardPage.otworzFormularzUtworzeniaTypu(dane.typKafelkaPion);
      await formularz.wypelnijNowaJednostke(jednostka);
      // Warunek przypadku: formularz Pionu nie ma pytania o jednostki wewnętrzne ani sekcji kosztów.
      await expect(formularz.jednostkiWewnetrzne.pytanie).toHaveCount(0);
      await expect(formularz.ewidencjaKosztowTak).toHaveCount(0);

      // Act
      const podglad = await formularz.wyslij(uzasadnienie);
      zgloszeniaDoWycofania.push(podglad.adres());

      // Assert
      await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
      await expect(podglad.daneZgloszenia).toContainText(jednostka.nazwaPelna);
    },
  );

  test(
    'TC-224 Utworzenie Pionu bez obszaru',
    {
      tag: ['@TC-224', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e],
      annotation: ZALOZENIE_FORMULARZA,
    },
    async ({ dashboardPage }) => {
      // Arrange
      const { jednostka, uzasadnienie } = zbudujDaneUtworzenia('TC-224', dane.nowaJednostka);
      const formularz = await dashboardPage.otworzFormularzUtworzeniaTypu(dane.typKafelkaPion);
      await formularz.wypelnijNowaJednostke({ ...jednostka, obszar: undefined });
      await formularz.uzasadnienie.fill(uzasadnienie);

      // Act
      await formularz.sprobujWyslac();

      // Assert
      await expect(formularz.komunikatWalidacji(dane.komunikatBrakuObszaru)).toBeVisible();
      await expect(formularz.page).not.toHaveURL(/RequestId=[1-9]/);
    },
  );

  test(
    'TC-225 Brak możliwości zgłoszenia obszaru z formularza',
    {
      tag: ['@TC-225', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
      annotation: ZALOZENIE_FORMULARZA,
    },
    async ({ dashboardPage }) => {
      // Arrange
      // Dashboard roli otwiera fixture.

      // Act
      await dashboardPage.goto();

      // Assert
      // Kafelek Pionu widoczny – dashboard wczytany, więc brak kafelka obszaru coś znaczy.
      await expect(dashboardPage.przyciskNowegoZgloszeniaTypu(dane.typKafelkaPion)).toBeVisible();
      await expect(dashboardPage.przyciskNowegoZgloszeniaTypu(dane.typKafelkaObszar)).toHaveCount(0);
    },
  );
});

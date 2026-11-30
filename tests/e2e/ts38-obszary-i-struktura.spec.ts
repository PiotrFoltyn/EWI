import { escapujRegex } from '../../src/utils/wzorce';
import * as ts38Dane from '../../src/data/json/ts38-obszary-i-struktura.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs38 } from '../../src/data/types/karta-jednostki.types';
import { expect, test } from '../../src/fixtures';

const dane: DaneTs38 = ts38Dane;

// Administrator – scenariusz nie sprawdza uprawnień (zasada: domyślnie konto Administratora, P-38).
test.use({ rola: Rola.Administrator });

const BRAK_ZARZADZANIA_OBSZARAMI =
  'Dev 23.11.2026: panel „Zarządzanie” ma tylko „Słowniki” (Kod regionu, Kod spółki, Departamenty / biora, Rodzaj MPK, Typ jednostki, Typ jednostki / MPK) i „Import jednostek” – brak zarządzania obszarami (BR-ZGL-09, [FIG] 22.10).';

test.describe(
  'TS_38 – Zarządzanie obszarami i struktura obszar – pion – jednostka',
  { tag: ['@TS_38', '@BR-ZGL-07', '@BR-ZGL-09', '@KO-16.4'] },
  () => {
    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-269 Dodanie obszaru przez administratora',
      { tag: ['@TC-269', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      () => {
        // TODO [ZAŁOŻENIE]: po udostępnieniu – obszar z datą i godziną (builder), widoczny na liście „Obszar*” formularza.
        test.fixme(true, BRAK_ZARZADZANIA_OBSZARAMI);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-270 Edycja nazwy obszaru',
      { tag: ['@TC-270', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e] },
      () => {
        test.fixme(true, BRAK_ZARZADZANIA_OBSZARAMI);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-271 Likwidacja obszaru z przypisanymi pionami',
      { tag: ['@TC-271', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, '@P-46'] },
      () => {
        test.fixme(true, BRAK_ZARZADZANIA_OBSZARAMI);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-272 Brak zarządzania obszarami dla Zgłaszającego',
      { tag: ['@TC-272', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      () => {
        // TODO [ZAŁOŻENIE]: konto „Zgłaszający KOC/SJO/Pion” otwiera adres panelu obszarów – ekran `InvalidPermissions`.
        test.fixme(true, `${BRAK_ZARZADZANIA_OBSZARAMI} Brak też konta „Zgłaszający KOC/SJO/Pion”.`);
      },
    );

    test(
      'TC-273 Ścieżka struktury na karcie jednostki',
      {
        tag: ['@TC-273', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: {
          type: 'założenie',
          description:
            'KOC = pierwsza aktywna jednostka z filtra „KOC (departament/biuro)” (tylko odczyt). Ścieżka na dev: „Obszar: … › Pion: … › <nazwa>” (podgląd zgłoszenia, 23.11.2026); brak grafiki = brak obrazów i diagramów (canvas) w sekcji.',
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        const rejestr = await dashboardPage.otworzRejestrJednostek();
        await rejestr.filtry.ustaw(dane.filtryAktywnejKoc);

        // Act
        const karta = await rejestr.otworzKarte(0);

        // Assert
        const nazwa = (await karta.nazwaWNaglowku.innerText()).trim();
        for (const element of dane.elementySciezki) {
          await expect(karta.sekcjaStruktury).toContainText(element);
        }
        await expect(karta.sekcjaStruktury).toContainText(
          new RegExp(`${escapujRegex(dane.separatorSciezki)}\\s*${escapujRegex(nazwa)}`),
        );
        // Ikony interfejsu (SVG) nie są „grafiką struktury” – sprawdzane obrazy i diagramy (canvas).
        await expect(karta.sekcjaStruktury.locator('img, canvas')).toHaveCount(0);
      },
    );
  },
);

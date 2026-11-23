import * as ts47Dane from '../../src/data/json/ts47-oddzialy-w-likwidacji.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs47 } from '../../src/data/types/zgloszenia.types';
import { expect, test } from '../../src/fixtures';
import { KafelekJednostek } from '../../src/pages/dashboard.page';
import { wzorzecLacznejLiczbyWynikow } from '../../src/utils/wzorce';

const dane: DaneTs47 = ts47Dane;

test.use({ rola: Rola.Administrator });

const WARUNKOWO_K01 = {
  type: 'uwaga',
  description:
    'Scenariusz warunkowy (K-01 / P-53) – oddziały poza zestawem UAT do decyzji o MVP. Uruchamialne przypadki sprawdzają oddział w likwidacji istniejący na dev (tylko odczyt).',
};

test.describe(
  'TS_47 – Oddziały w likwidacji – okres karencji i zamknięcie',
  { tag: ['@TS_47', '@BR-PAR-03', '@KO-15.9', '@K-01'], annotation: WARUNKOWO_K01 },
  () => {
    test(
      'TC-331 Blokada zgłoszeń dla oddziału w likwidacji',
      {
        tag: ['@TC-331', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e],
        annotation: {
          type: 'założenie',
          description:
            'Brak roli „Zgłaszający Oddziały” – sprawdzane kontem Administratora (ma „Zgłoś zmianę” / „Zgłoś likwidację” dla jednostek aktywnych). „Nieaktywne” = przycisk niewidoczny albo zablokowany. Komórki oddziału – pierwsza jednostka z tabeli komórek MPK karty oddziału.',
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        const rejestr = await dashboardPage.otworzRejestrJednostek();
        await rejestr.filtry.ustaw(dane.filtryOddzialuWLikwidacji);

        // Act
        const karta = await rejestr.otworzKarte(0);

        // Assert
        for (const przycisk of [karta.przyciskZglosZmiane, karta.przyciskZglosLikwidacje]) {
          await expect(przycisk.and(karta.page.locator(':enabled'))).toHaveCount(0);
        }
        // Komórka oddziału = pierwszy wiersz tabeli komórek MPK z linkiem do innej karty.
        const wierszKomorki = karta.tabelaKomorekMpk
          .getByRole('row')
          .filter({ has: karta.page.getByRole('link') })
          .first();
        await expect(wierszKomorki).toBeVisible();
        const mpkKomorki = (await wierszKomorki.getByRole('gridcell').first().innerText()).trim();
        const kartaKomorki = await karta.przejdzDoJednostkiZTabeli(mpkKomorki);
        for (const przycisk of [kartaKomorki.przyciskZglosZmiane, kartaKomorki.przyciskZglosLikwidacje]) {
          await expect(przycisk.and(kartaKomorki.page.locator(':enabled'))).toHaveCount(0);
        }
      },
    );

    test(
      'TC-332 Kafelek Oddziały w likwidacji',
      {
        tag: ['@TC-332', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: {
          type: 'założenie',
          description:
            'Dev 23.11.2026: kafelek informacyjny „Oddziały w likwidacji <n>” z opisem „Najbliższy koniec okresu: …” – bez liczby dni najdłużej / średnio ([FIG]). Licznik porównywany z Rejestrem (jak TS_08 / TC-38); dwóch oddziałów z różnymi terminami na dev nie ma.',
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        await dashboardPage.poWczytaniuKolejek();

        // Act
        const licznik = await dashboardPage.licznikKafelka(KafelekJednostek.OddzialyWLikwidacji);

        // Assert
        await expect(dashboardPage.kafelek(KafelekJednostek.OddzialyWLikwidacji)).toContainText(dane.opisKafelka);
        const rejestr = await dashboardPage.otworzRejestrJednostek();
        await rejestr.filtry.ustaw(dane.filtryOddzialuWLikwidacji);
        await expect(rejestr.licznikWynikow).toHaveText(wzorzecLacznejLiczbyWynikow(licznik));
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-333 Przypomnienie 2 tygodnie przed końcem karencji',
      { tag: ['@TC-333', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e] },
      () => {
        test.fixme(
          true,
          'Typ brzegowy. Wymaga zmiany daty systemowej dev (14 dni przed końcem karencji) i miejsca prezentacji przypomnień – brak w UI dev 23.11.2026.',
        );
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-334 Brak automatycznego zamknięcia po terminie',
      { tag: ['@TC-334', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e] },
      () => {
        test.fixme(
          true,
          'Typ brzegowy. Wymaga oddziału z terminem karencji, który minął wczoraj (zmiana daty systemowej).',
        );
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-335 Zamknięcie oddziału przez administratora',
      { tag: ['@TC-335', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e] },
      () => {
        test.fixme(
          true,
          '„Zamknij oddział” jest nieodwracalne, a na dev jest jeden oddział w likwidacji (z migracji) – zamknięcie zniszczyłoby dane dla TC-331, TC-332 i TS_08 / TC-38. Do wykonania na danych jednorazowych.',
        );
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-336 Zamknięcie oddziału przed końcem karencji',
      { tag: ['@TC-336', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@P-54'] },
      () => {
        test.fixme(true, 'Typ brzegowy. Jak TC-335 – nieodwracalne zamknięcie jedynego oddziału w likwidacji na dev.');
      },
    );
  },
);

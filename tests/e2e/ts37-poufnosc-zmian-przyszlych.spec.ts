import { dataEwi } from '../../src/components/kalendarz.component';
import { JEDNO_KONTO_UZYTKOWNIKA } from '../../src/data/blokady';
import { dataZaDni } from '../../src/data/builders/zgloszenie.builder';
import * as ts37Dane from '../../src/data/json/ts37-poufnosc-zmian-przyszlych.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs37 } from '../../src/data/types/zgloszenia.types';
import { expect, test } from '../../src/fixtures';
import { zlozZmiane, zrealizujZmiane } from '../../src/flows/obieg-zgloszenia.flow';
import { KafelekJednostek } from '../../src/pages/dashboard.page';
import { KolumnaZmiany, StatusZgloszenia } from '../../src/pages/podglad-zgloszenia.page';

const dane: DaneTs37 = ts37Dane;

// Rola pliku: Administrator (realizacja zmiany); zgłaszający – Użytkownik podstawowy (`dashboardRoli`).
test.use({ rola: Rola.Administrator });

test.describe.configure({ mode: 'default', timeout: 300_000 });

const ZALOZENIE_DANYCH = {
  type: 'założenie',
  description:
    'Zmianę nazwy długiej JT z datą obowiązywania jutro (D) składa Użytkownik podstawowy, a Administrator ją realizuje („Zapisz zmiany w jednostce” kończy zgłoszenie – TS_22). Jednostka zostaje zmieniona na dev.',
};

test.describe(
  'TS_37 – Poufność zmian i jednostek z datą przyszłą',
  { tag: ['@TS_37', '@BR-BEZ-01', '@PO-11'], annotation: ZALOZENIE_DANYCH },
  () => {
    test(
      'TC-264 Zgłaszający widzi swoją zmianę z datą przyszłą',
      { tag: ['@TC-264', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const { adres, nazwaDluga } = await zlozZmiane(
          uzytkownik,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-264',
          dane.dniDoZmiany,
        );
        await zrealizujZmiane(dashboardPage, adres);
        await uzytkownik.goto();

        // Act
        const podglad = await uzytkownik.otworzMojeZgloszenie(nazwaDluga);

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zakonczone)).toBeVisible();
        await expect(podglad.daneZgloszenia).toContainText(
          podglad.wzorzecPola(dane.etykietaZmianaObowiazujeOd, dataEwi(dataZaDni(dane.dniDoZmiany))),
        );
        const wiersz = podglad.wierszZmianyPola(dane.poleNazwyWPodgladzie);
        await expect(wiersz).toHaveCount(1);
        await expect(podglad.komorkaZmiany(wiersz, KolumnaZmiany.Bylo)).not.toBeEmpty();
        await expect(podglad.komorkaZmiany(wiersz, KolumnaZmiany.Bedzie)).toHaveText(nazwaDluga);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-265 Inny użytkownik nie widzi planowanej zmiany',
      { tag: ['@TC-265', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      () => {
        // TODO [ZAŁOŻENIE]: drugie konto „Użytkownik podstawowy” otwiera kartę JT po zmianie z TC-264 – stara nazwa,
        // brak nowej i informacji „zmiana od [data]”.
        test.fixme(true, JEDNO_KONTO_UZYTKOWNIKA);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-266 Zmiana jawna dla wszystkich po dacie obowiązywania',
      { tag: ['@TC-266', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      () => {
        test.fixme(
          true,
          'P-29: wymaga zmiany daty systemowej dev lub oczekiwania do dnia D – poza zasięgiem testu e2e (jak TS_22 / TC-156).',
        );
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-267 Rola podstawowa nie widzi jednostki przyszłej',
      { tag: ['@TC-267', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      () => {
        test.fixme(
          true,
          'Dev 23.11.2026: „Data utworzenia” na formularzu utworzenia jest zablokowana (zawsze dziś – TS_28 / TC-360), a zakończenie utworzenia blokuje defekt zapisu parametryzacji – nie da się przygotować jednostki przyszłej. Wymaga też drugiego konta „Użytkownik podstawowy”.',
        );
      },
    );

    test(
      'TC-268 Administrator widzi zmiany z datą przyszłą',
      {
        tag: ['@TC-268', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@P-45'],
        annotation: {
          type: 'do analizy',
          description:
            'Kafelek „Zmiany z datą przyszłą” jest informacyjny (licznik, bez listy – dev 23.11.2026) – sprawdzany wzrost licznika i status jednostki „Zmiana zaplanowana” (niezweryfikowany, jak TS_22 / TC-155). Licznik wspólny – równoległe zmiany zmienią wynik.',
        },
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const { adres, mpk } = await zlozZmiane(
          uzytkownik,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-268',
          dane.dniDoZmiany,
        );
        await dashboardPage.goto();
        const licznikPrzed = await dashboardPage.licznikKafelka(KafelekJednostek.ZmianyZDataPrzyszla);
        await zrealizujZmiane(dashboardPage, adres);

        // Act
        await dashboardPage.goto();

        // Assert
        await expect
          .poll(() => dashboardPage.licznikKafelka(KafelekJednostek.ZmianyZDataPrzyszla))
          .toBe(licznikPrzed + 1);
        const karta = await (await dashboardPage.otworzRejestrJednostek()).otworzKarteJednostki(mpk);
        await expect(karta.znacznikiNaglowka.filter({ hasText: dane.statusJednostkiZmianaZaplanowana })).toHaveCount(1);
      },
    );
  },
);

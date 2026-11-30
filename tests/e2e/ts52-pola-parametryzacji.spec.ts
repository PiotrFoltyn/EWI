import { dataIso } from '../../src/components/kalendarz.component';
import { DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION, DEFEKT_ZAPISU_PARAMETRYZACJI } from '../../src/data/blokady';
import { dataZaDni, zbudujNumeryTestowe } from '../../src/data/builders/zgloszenie.builder';
import * as ts52Dane from '../../src/data/json/ts52-pola-parametryzacji.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs52 } from '../../src/data/types/pola.types';
import { expect, test } from '../../src/fixtures';
import {
  przejmij,
  przejmijIOtworzParametryzacje,
  zlozUtworzenieJt,
  zlozUtworzenieTypu,
} from '../../src/flows/obieg-zgloszenia.flow';
import type { DashboardPage } from '../../src/pages/dashboard.page';
import { type ParametryzacjaPage, PoleParametryzacji, RekordParametryzacji } from '../../src/pages/parametryzacja.page';

const dane: DaneTs52 = ts52Dane;

const DEFEKT_OZSI_NADRZEDNEJ =
  'Defekt: O-ZSI jednostki nadrzędnej (rzeczywistej i wg nowej typologii) nie podstawia się z wpisanego O-ZSI (dev 25.11.2026). Po poprawce usuń fixme.';

test.use({ rola: Rola.Administrator });

// Testy po kolei w jednym workerze – współdzielą jedno zaakceptowane zgłoszenie utworzenia JT (patrz `parametryzacjaJt`).
test.describe.configure({ mode: 'default', timeout: 240_000 });

const ZALOZENIE_ZGLOSZENIA = {
  type: 'założenie',
  description:
    'Ekran parametryzacji JT (dev 23.11.2026). Jedno zgłoszenie utworzenia JT (adres „ul. Puławska <nr z buildera>/3”) na worker, zgłoszone i zaakceptowane przez Administratora – zostaje na dev jako „Zaakceptowane” (zapis parametryzacji blokuje defekt). Testy niczego nie zapisują, więc nie wpływają na siebie. Przypadki dla KOC opisane w pliku pól tak samo dla JT – sprawdzane na JT.',
};

/** Adres zaakceptowanego zgłoszenia utworzenia JT – jedno na worker. */
let adresZgloszeniaJt: string | undefined;

/** Nr budynku siedziby tego zgłoszenia (builder – unikalny w przebiegu). */
let nrBudynkuJt = '';

/**
 * Otwiera parametryzację współdzielonego zgłoszenia utworzenia JT; przy pierwszym użyciu w workerze zgłasza JT,
 * przejmuje ją i akceptuje.
 * @param administrator - dashboard Administratora
 * @param doSprzatania - lista zgłoszeń do wycofania (gdy błąd nastąpi przed akceptacją)
 * @returns ekran parametryzacji
 */
async function parametryzacjaJt(administrator: DashboardPage, doSprzatania: string[]): Promise<ParametryzacjaPage> {
  if (!adresZgloszeniaJt) {
    const { adres, nrBudynku } = await zlozUtworzenieJt(
      administrator,
      dane.nowaJednostka,
      doSprzatania,
      'TS_52',
      false,
    );
    nrBudynkuJt = nrBudynku;
    const parametryzacja = await przejmijIOtworzParametryzacje(administrator, adres);
    adresZgloszeniaJt = adres;
    return parametryzacja;
  }
  return (await administrator.otworzZgloszenie(adresZgloszeniaJt)).otworzParametryzacje();
}

test.describe(
  'TS_52 – Pola podstawiane i wyliczane na ekranie parametryzacji wg pliku pól',
  {
    tag: ['@TS_52', '@BR-PAR-01', '@BR-NUM-08', '@BR-NUM-10', '@KO-6', '@KO-9', '@KO-10', '@KO-11', '@PO-10'],
    annotation: ZALOZENIE_ZGLOSZENIA,
  },
  () => {
    test(
      'TC-371 Pole Wartość = Nr PS + numer rozliczeniowy',
      { tag: ['@TC-371', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const { numerRozliczeniowy } = dane.tc371;
        const parametryzacja = await parametryzacjaJt(dashboardPage, zgloszeniaDoWycofania);
        const ps = await parametryzacja.podpowiedzianyPs();

        // Act
        await parametryzacja.pole(PoleParametryzacji.NumerRozliczeniowy).selectOption(numerRozliczeniowy);

        // Assert
        await expect(parametryzacja.pole(PoleParametryzacji.Wartosc)).toHaveValue(`${ps}${numerRozliczeniowy}`);
        await expect(parametryzacja.pole(PoleParametryzacji.Wartosc)).toBeDisabled();
      },
    );

    test(
      'TC-372 Pole ulica_nr złożone z adresu zgłoszenia',
      {
        tag: ['@TC-372', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@P-65'],
        annotation: {
          type: 'założenie',
          description: 'ulica_nr = pole „Ulica / Numer”; separator budynek/lokal „/” (P-65 – propozycja).',
        },
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        // Zgłoszenie z adresem „ul. Puławska <nr z buildera>/3” – `parametryzacjaJt`.
        const { przedrostek, ulica, nrLokalu } = dane.nowaJednostka;

        // Act
        const parametryzacja = await parametryzacjaJt(dashboardPage, zgloszeniaDoWycofania);

        // Assert
        await expect(parametryzacja.pole(PoleParametryzacji.UlicaNumer)).toHaveValue(
          `${przedrostek ?? ''} ${ulica ?? ''} ${nrBudynkuJt}/${nrLokalu ?? ''}`,
        );
        await expect(parametryzacja.pole(PoleParametryzacji.KodPocztowy)).toHaveValue(
          dane.nowaJednostka.kodPocztowy ?? '',
        );
        await expect(parametryzacja.pole(PoleParametryzacji.Miasto)).toHaveValue(dane.nowaJednostka.miasto ?? '');
      },
    );

    test(
      'TC-373 PS i O-ZSI jednostki nadrzędnej dla KOC i JT',
      {
        tag: ['@TC-373', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: {
          type: 'defekt',
          description:
            'Dev 23.11 i 25.11.2026: po wpisaniu O-ZSI pola „Identyfikator O-ZSI jednostki nadrzędnej (rzeczywistej)” i „Jednostka nadrzędna O-ZSI wg nowej typologii” pozostają puste – plik pól i TC-373: = wpisany O-ZSI. „PS jednostki nadrzędnej” = Nr PS działa. Test pominięty (fixme) do czasu poprawki.',
        },
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_OZSI_NADRZEDNEJ);

        // Arrange
        const { ozsi } = zbudujNumeryTestowe();
        const parametryzacja = await parametryzacjaJt(dashboardPage, zgloszeniaDoWycofania);
        // Dev 25.11.2026: „Nr PS” podpowiadany (pierwszy wolny) – bez wpisywania.
        const ps = await parametryzacja.podpowiedzianyPs();

        // Act
        await parametryzacja.pole(PoleParametryzacji.Ozsi).fill(ozsi);

        // Assert
        await expect(parametryzacja.pole(PoleParametryzacji.PsJednostkiNadrzednej)).toHaveValue(ps);
        await expect(parametryzacja.pole(PoleParametryzacji.OzsiNadrzednej)).toHaveValue(ozsi);
        await expect(parametryzacja.pole(PoleParametryzacji.OzsiNadrzednejTypologia)).toHaveValue(ozsi);
      },
    );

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

    test(
      'TC-375 Numery rozliczeniowe wg typu',
      {
        tag: [
          '@TC-375',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.regresja,
          '@BR-NUM-08',
        ],
        annotation: {
          type: 'założenie',
          description:
            'Sprawdzana JT (lista 10200003 / 10201068); KOC, SJO i Pion – TS_33 / TC-237, TC-239 i TS_34 / TC-244 (rola KOC).',
        },
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        // Zaakceptowane zgłoszenie JT – `parametryzacjaJt`.

        // Act
        const parametryzacja = await parametryzacjaJt(dashboardPage, zgloszeniaDoWycofania);

        // Assert
        await expect(parametryzacja.pole(PoleParametryzacji.NumerRozliczeniowy).locator('option')).toHaveText(
          dane.numeryRozliczenioweJt,
        );
      },
    );

    test(
      'TC-376 Ważne od i Ważne do',
      {
        tag: ['@TC-376', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: {
          type: 'do analizy',
          description:
            'Dev 23.11.2026: „Ważne od” i „Ważne do” to pola data-godzina z tą samą wartością (data zgłoszenia) – „Ważne do” ≠ 9999-12-31. Data utworzenia D = dziś (pole zablokowane – TS_28).',
        },
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        // Zgłoszenie z datą utworzenia dziś – `parametryzacjaJt`.

        // Act
        const parametryzacja = await parametryzacjaJt(dashboardPage, zgloszeniaDoWycofania);

        // Assert
        await expect(parametryzacja.pole(PoleParametryzacji.WazneOd)).toHaveValue(
          new RegExp(`^${dataIso(dataZaDni(0))}`),
        );
        await expect(parametryzacja.pole(PoleParametryzacji.WazneDo)).toHaveValue(new RegExp(`^${dane.wazneDo}`));
      },
    );

    test(
      'TC-377 Rodzaj MPK – lista wartości',
      {
        tag: ['@TC-377', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@P-60'],
        annotation: {
          type: 'założenie',
          description: 'Lista sprawdzana na JT (plik pól: KOC / SJO / JT – wybór W, H lub E).',
        },
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        // Zaakceptowane zgłoszenie JT – `parametryzacjaJt`.

        // Act
        const parametryzacja = await parametryzacjaJt(dashboardPage, zgloszeniaDoWycofania);

        // Assert
        const opcje = parametryzacja.pole(PoleParametryzacji.RodzajMpk).locator('option');
        for (const kod of dane.opcjeRodzajuMpk) {
          await expect(opcje.filter({ hasText: new RegExp(`^${kod} - `) }), `rodzaj „${kod}”`).toHaveCount(1);
        }
      },
    );

    test(
      'TC-378 Statystyczna – podczytanie pól i O-ZSI do wypełnienia',
      {
        tag: [
          '@TC-378',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.regresja,
          '@P-58',
        ],
        annotation: {
          type: 'do analizy',
          description:
            'Dev 25.11.2026: „Zapisz parametryzację” z pustym O-ZSI rekordu statystycznego nie pokazuje „This field is required.” – otwiera okno „Zapisać parametryzację?” (podsumowanie bez O-ZSI statystycznej) i alert „Index out of bounds. Index 16 for empty list.”. Ekran opisuje O-ZSI statystycznej jako „do wypełnienia” – do wyjaśnienia, czy pole jest wymagane. Test sprawdza przypadek z arkusza (bez zapisu).',
        },
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const numery = zbudujNumeryTestowe();
        const parametryzacja = await parametryzacjaJt(dashboardPage, zgloszeniaDoWycofania);

        // Act
        await parametryzacja.pole(PoleParametryzacji.Jo1).fill(numery.jo1);
        await parametryzacja.pole(PoleParametryzacji.Ozsi).fill(numery.ozsi);

        // Assert
        const statystyczny = RekordParametryzacji.Statystyczny;
        // Dev 25.11.2026: JO2 – lista wyszukiwana („<kod> - <opis>”).
        await expect(parametryzacja.lista(PoleParametryzacji.Jo2, statystyczny)).toHaveText(
          new RegExp(`^\\s*${dane.jo2Statystyczny}\\b`),
        );
        await expect(parametryzacja.pole(PoleParametryzacji.Jo1, statystyczny)).toHaveValue(numery.jo1);
        await expect(parametryzacja.pole(PoleParametryzacji.NazwaDluga, statystyczny)).toBeDisabled();
        await expect(parametryzacja.pole(PoleParametryzacji.Ozsi, statystyczny)).toHaveValue('');
        await expect(parametryzacja.pole(PoleParametryzacji.Ozsi, statystyczny)).toBeEditable();
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-379 Zakończenie bez O-ZSI jednostki statystycznej',
      { tag: ['@TC-379', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e] },
      () => {
        // TODO [ZAŁOŻENIE]: po poprawce – zapis bez O-ZSI statystycznej i „Zakończ” (`PodgladZgloszeniaPage.sprobujZakonczyc`).
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-380 Wyróżnienie zmienianych pól na ekranie zmiany',
      { tag: ['@TC-380', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      () => {
        test.fixme(
          true,
          `Dev 23.11.2026: ekran „Zmiana danych” pokazuje tylko zmieniane pola (obecna i nowa wartość, „Tylko zmieniane pola”) – bez pełnego widoku rekordów z wyróżnieniem. ${DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION}`,
        );
      },
    );
  },
);

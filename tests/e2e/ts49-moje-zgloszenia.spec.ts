import { DEFEKT_ZAPISU_PARAMETRYZACJI } from '../../src/data/blokady';
import * as ts49Dane from '../../src/data/json/ts49-moje-zgloszenia.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs49 } from '../../src/data/types/zgloszenia.types';
import { expect, test } from '../../src/fixtures';
import { zlozZmiane } from '../../src/flows/obieg-zgloszenia.flow';
import { PodgladZgloszeniaPage } from '../../src/pages/podglad-zgloszenia.page';

const dane: DaneTs49 = ts49Dane;

// Rola pliku: Administrator (P-38). TC-347 i TC-348 sprawdzają uprawnienia: konto A = Użytkownik podstawowy
// (`dashboardRoli`), konto B = Administrator (drugiego konta roli brak).
test.use({ rola: Rola.Administrator });

// Testy po kolei: zgłoszenia blokują jednostki, a równoległe testy wybrałyby tę samą wolną JT.
test.describe.configure({ mode: 'default', timeout: 240_000 });

const KONTO_B = {
  type: 'założenie',
  description:
    'Konto A = Użytkownik podstawowy (`dashboardRoli`), konto B = Administrator (rola pliku; w .env jest jedno konto „Użytkownik podstawowy”). Zgłoszenia zmiany nazwy długiej wolnych JT (wartości z datą i godziną); sprzątanie: `zgloszeniaDoZamkniecia` (Administrator wycofuje własne).',
};

const ROK = new Date().getFullYear();

test.describe(
  'TS_49 – Lista Moje zgłoszenia i numeracja zgłoszeń',
  { tag: ['@TS_49', '@BR-ZGL-03', '@KO-1.5', '@KO-4.2'] },
  () => {
    test(
      'TC-347 Moje zgłoszenia zawierają tylko własne zgłoszenia',
      {
        tag: ['@TC-347', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: KONTO_B,
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const kontoA = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const { nazwaDluga: zgloszenieA } = await zlozZmiane(
          kontoA,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-347 A',
          dane.dniDoZmiany,
        );
        const { nazwaDluga: zgloszenieB } = await zlozZmiane(
          dashboardPage,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-347 B',
          dane.dniDoZmiany,
        );
        await kontoA.goto();

        // Act
        await kontoA.poWczytaniuKolejek();
        await kontoA.sortujMojeZgloszeniaOdNajnowszych();

        // Assert
        await expect(kontoA.wierszMojegoZgloszenia(zgloszenieA)).toHaveCount(1);
        await expect(kontoA.wierszMojegoZgloszenia(zgloszenieB)).toHaveCount(0);
      },
    );

    test(
      'TC-348 Brak dostępu do cudzego zgłoszenia przez URL',
      {
        tag: ['@TC-348', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          KONTO_B,
          {
            type: 'założenie',
            description:
              'Informacja o braku uprawnień = ekran OutSystems `InvalidPermissions` (P-04, jak TS_09 / TC-46). Gdy aplikacja pokaże szczegóły cudzego zgłoszenia, test jest czerwony (defekt KO 4.6).',
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const kontoA = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const { adres, nazwaDluga } = await zlozZmiane(
          dashboardPage,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-348',
          dane.dniDoZmiany,
        );

        // Act
        await kontoA.page.goto(adres);

        // Assert
        const podglad = new PodgladZgloszeniaPage(kontoA.page);
        await expect(podglad.komunikatBrakuUprawnien).toBeVisible();
        await expect(podglad.page.getByText(nazwaDluga)).toHaveCount(0);
      },
    );

    test(
      'TC-349 Unikalne numery kolejnych zgłoszeń',
      {
        tag: ['@TC-349', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          KONTO_B,
          {
            type: 'do analizy',
            description:
              'Dev 23.11.2026: numer „ZG/<rok>/<nr>” widać na karcie jednostki i w historii zmian, ale nie w „Moje zgłoszenia” ani na podglądzie – asercje widoczności numeru miękkie (`expect.soft`). Numer wyliczany z RequestId (`PodgladZgloszeniaPage.numer`).',
          },
        ],
      },
      async ({ dashboardPage, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const pierwsze = await zlozZmiane(
          dashboardPage,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-349 1',
          dane.dniDoZmiany,
        );

        // Act
        const drugie = await zlozZmiane(
          dashboardPage,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-349 2',
          dane.dniDoZmiany,
        );

        // Assert
        expect(drugie.mpk, 'dwie różne JT').not.toBe(pierwsze.mpk);
        const podgladPierwszego = await dashboardPage.otworzZgloszenie(pierwsze.adres);
        const numerPierwszego = podgladPierwszego.numer(ROK);
        await expect.soft(podgladPierwszego.daneZgloszenia, 'numer na podglądzie').toContainText(numerPierwszego);
        const podgladDrugiego = await dashboardPage.otworzZgloszenie(drugie.adres);
        const numerDrugiego = podgladDrugiego.numer(ROK);
        expect(numerPierwszego).toMatch(new RegExp(dane.wzorzecNumeru));
        expect(numerDrugiego).toMatch(new RegExp(dane.wzorzecNumeru));
        expect(numerDrugiego).not.toBe(numerPierwszego);
        await dashboardPage.goto();
        await dashboardPage.poWczytaniuKolejek();
        await dashboardPage.sortujMojeZgloszeniaOdNajnowszych();
        await expect
          .soft(dashboardPage.wierszMojegoZgloszenia(drugie.nazwaDluga), 'numer w „Moje zgłoszenia”')
          .toContainText(numerDrugiego);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-350 Zakończone zgłoszenie pokazuje wynik',
      { tag: ['@TC-350', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@BR-NUM-10'] },
      () => {
        // TODO [ZAŁOŻENIE]: zgłoszenie utworzenia JT zakończone parametryzacją (TS_34 / TC-247) – podgląd z MPK, PS, O-ZSI
        // i linkiem do karty jednostki.
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);
      },
    );
  },
);

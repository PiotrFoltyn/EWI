import { BRAK_KONTA_AKCEPTUJACEGO, BRAK_KONTA_KOC } from '../../src/data/blokady';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import { test } from '../../src/fixtures';

test.use({ rola: Rola.Administrator });

/** Przypadki TS_50 – wszystkie wymagają zgłoszeń KOC / SJO / Pion albo akceptacji kosztów. */
const PRZYPADKI = [
  {
    id: 'TC-351',
    nazwa: 'Zmiana adresu KOC dla zaznaczonych jednostek podległych',
    priorytet: TAGI.priorytet.wysoki,
    rodzaj: TAGI.rodzaj.pozytywny,
    regresja: true,
    powod: `${BRAK_KONTA_KOC} Wymaga też KOC z jednostkami wewnętrznymi – utworzenie blokuje defekt zapisu parametryzacji.`,
  },
  {
    id: 'TC-352',
    nazwa: 'Zmiana nazwy KOC aktualizuje nazwę jednostki statystycznej',
    priorytet: TAGI.priorytet.sredni,
    rodzaj: TAGI.rodzaj.pozytywny,
    regresja: false,
    powod: BRAK_KONTA_KOC,
  },
  {
    id: 'TC-353',
    nazwa: 'Zmiana adresu Pionu dotyczy tylko jednostki głównej',
    priorytet: TAGI.priorytet.sredni,
    rodzaj: TAGI.rodzaj.pozytywny,
    regresja: false,
    powod: `${BRAK_KONTA_KOC} Dev 23.11.2026: ekran zmian nie ma kolumny „Dotyczy rekordów” (znacznik „(+JS)” w „Pole w SAP” – TS_19).`,
  },
  {
    id: 'TC-354',
    nazwa: 'Realizacja likwidacji SJO',
    priorytet: TAGI.priorytet.wysoki,
    rodzaj: TAGI.rodzaj.pozytywny,
    regresja: true,
    powod: BRAK_KONTA_KOC,
  },
  {
    id: 'TC-355',
    nazwa: 'Realizacja likwidacji Pionu',
    priorytet: TAGI.priorytet.wysoki,
    rodzaj: TAGI.rodzaj.pozytywny,
    regresja: true,
    powod: BRAK_KONTA_KOC,
  },
  {
    id: 'TC-356',
    nazwa: 'Zmiana przeznaczenia MPK JT na kosztowe – rodzaj MPK',
    priorytet: TAGI.priorytet.sredni,
    rodzaj: TAGI.rodzaj.pozytywny,
    regresja: false,
    powod: BRAK_KONTA_AKCEPTUJACEGO,
  },
  {
    id: 'TC-357',
    nazwa: 'Identyfikatory spoza zamkniętej listy pól nie podlegają zmianie',
    priorytet: TAGI.priorytet.wysoki,
    rodzaj: TAGI.rodzaj.negatywny,
    regresja: true,
    // TODO [ZAŁOŻENIE]: dla JT sprawdzone na dev 23.11.2026 – „Wybierz co zmieniasz” ma tylko nazwy i adres (TS_13).
    powod: `${BRAK_KONTA_KOC} Formularz zmiany KOC niewidoczny bez roli.`,
  },
] as const;

test.describe(
  'TS_50 – Kaskada zmian na jednostki podległe i likwidacja SJO oraz Pionu',
  { tag: ['@TS_50', '@BR-PAR-02', '@BR-PAR-03', '@KO-14.4', '@KO-15', '@P-31'] },
  () => {
    for (const przypadek of PRZYPADKI) {
      // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
      test(
        `${przypadek.id} ${przypadek.nazwa}`,
        {
          tag: [
            `@${przypadek.id}`,
            przypadek.priorytet,
            przypadek.rodzaj,
            TAGI.warstwa.e2e,
            przypadek.regresja ? TAGI.kwalifikacja.regresja : TAGI.warstwa.e2e,
          ],
        },
        () => {
          test.fixme(true, przypadek.powod);
        },
      );
    }
  },
);

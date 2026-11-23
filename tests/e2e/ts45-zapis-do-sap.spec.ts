import { BRAK_INTEGRACJI_SAP, DEFEKT_ZAPISU_PARAMETRYZACJI } from '../../src/data/blokady';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import { test } from '../../src/fixtures';

test.use({ rola: Rola.Administrator });

/** Przypadki TS_45 – BAPI opcjonalne (P-30 wstrzymane); tryb ręczny (TC-323) blokuje defekt parametryzacji. */
const PRZYPADKI = [
  {
    id: 'TC-319',
    nazwa: 'Dane jednostki zapisane w SAP przez BAPI',
    priorytet: TAGI.priorytet.niski,
    rodzaj: TAGI.rodzaj.pozytywny,
    regresja: false,
    powod: BRAK_INTEGRACJI_SAP,
  },
  {
    id: 'TC-320',
    nazwa: 'Utrata komunikacji z SAP przy zapisie',
    priorytet: TAGI.priorytet.niski,
    rodzaj: TAGI.rodzaj.negatywny,
    regresja: false,
    powod: BRAK_INTEGRACJI_SAP,
  },
  {
    id: 'TC-321',
    nazwa: 'Ponowienie operacji po przywróceniu połączenia',
    priorytet: TAGI.priorytet.niski,
    rodzaj: TAGI.rodzaj.pozytywny,
    regresja: false,
    powod: BRAK_INTEGRACJI_SAP,
  },
  {
    id: 'TC-322',
    nazwa: 'Log operacji integracyjnych',
    priorytet: TAGI.priorytet.niski,
    rodzaj: TAGI.rodzaj.pozytywny,
    regresja: false,
    powod: `${BRAK_INTEGRACJI_SAP} Log w logach OutSystems na żądanie (P-10).`,
  },
  {
    id: 'TC-323',
    nazwa: 'Tryb ręczny – potwierdzenie wprowadzenia w SAP',
    priorytet: TAGI.priorytet.wysoki,
    rodzaj: TAGI.rodzaj.pozytywny,
    regresja: true,
    // TODO [ZAŁOŻENIE]: po poprawce – zgłoszenie utworzenia JT (Administrator), parametryzacja, „Zakończ” z oknem
    // potwierdzenia (`PodgladZgloszeniaPage.zakonczUtworzenie`) i wpis historii o ręcznym wykonaniu w SAP.
    powod: DEFEKT_ZAPISU_PARAMETRYZACJI,
  },
  {
    id: 'TC-324',
    nazwa: 'Status w EWI odpowiada statusowi w SAP po likwidacji',
    priorytet: TAGI.priorytet.niski,
    rodzaj: TAGI.rodzaj.pozytywny,
    regresja: false,
    powod: BRAK_INTEGRACJI_SAP,
  },
] as const;

test.describe(
  'TS_45 – Zapis do SAP i obsługa błędów integracji (warunkowo PO-22)',
  { tag: ['@TS_45', '@BR-SAP-01', '@KO-20', '@KO-18.5', '@PO-22', '@P-30'] },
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

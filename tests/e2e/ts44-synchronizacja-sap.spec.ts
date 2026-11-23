import { BRAK_INTEGRACJI_SAP } from '../../src/data/blokady';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import { test } from '../../src/fixtures';

test.use({ rola: Rola.Administrator });

/** Przypadki TS_44 – scenariusz opcjonalny (P-50: brak synchronizacji z SAP). */
const PRZYPADKI = [
  { id: 'TC-314', nazwa: 'Jednostka utworzona w SAP widoczna w EWI', rodzaj: TAGI.rodzaj.pozytywny, powod: '' },
  { id: 'TC-315', nazwa: 'Zmiana danych w SAP poza EWI', rodzaj: TAGI.rodzaj.pozytywny, powod: '' },
  { id: 'TC-316', nazwa: 'Synchronizacja PS i O-ZSI nadanych w SAP', rodzaj: TAGI.rodzaj.pozytywny, powod: '' },
  { id: 'TC-317', nazwa: 'Agencja z CBPiB tylko do odczytu', rodzaj: TAGI.rodzaj.negatywny, powod: '' },
  {
    id: 'TC-318',
    nazwa: 'Mail „Zakończone” z numerami po synchronizacji',
    rodzaj: TAGI.rodzaj.pozytywny,
    powod: ' Nieaktualny (18.11, P-34): mail po „Zakończ”, bez synchronizacji – pokrywa TS_24 / TC-176.',
  },
] as const;

test.describe(
  'TS_44 – Synchronizacja danych jednostek z SAP do EWI',
  { tag: ['@TS_44', '@BR-KAT-03', '@BR-KAT-04', '@BR-SAP-02', '@PO-14', '@P-50'] },
  () => {
    for (const przypadek of PRZYPADKI) {
      // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
      test(
        `${przypadek.id} ${przypadek.nazwa}`,
        { tag: [`@${przypadek.id}`, TAGI.priorytet.niski, przypadek.rodzaj, TAGI.warstwa.e2e] },
        () => {
          test.fixme(true, `${BRAK_INTEGRACJI_SAP}${przypadek.powod}`);
        },
      );
    }
  },
);

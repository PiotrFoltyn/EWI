import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import { test } from '../../src/fixtures';

test.use({ rola: Rola.Administrator });

const ODDZIALY_POZA_UAT =
  'Warunkowo K-01 / P-53: oddziały nie wchodzą do zestawu UAT do czasu decyzji o MVP; na dev brak roli „Zgłaszający Oddziały” i formularza zgłoszenia oddziału.';

/** Przypadki TS_46 – scenariusz warunkowy (K-01). */
const PRZYPADKI = [
  {
    id: 'TC-325',
    nazwa: 'Nazwy oddziału podpowiadane wg wzoru',
    priorytet: TAGI.priorytet.niski,
    rodzaj: TAGI.rodzaj.pozytywny,
  },
  {
    id: 'TC-326',
    nazwa: 'Oddział typu W wymaga oddziału nadrzędnego',
    priorytet: TAGI.priorytet.sredni,
    rodzaj: TAGI.rodzaj.pozytywny,
  },
  { id: 'TC-327', nazwa: 'Brak zgody dyrektora RBD', priorytet: TAGI.priorytet.sredni, rodzaj: TAGI.rodzaj.negatywny },
  {
    id: 'TC-328',
    nazwa: 'Parametryzacja oddziału – 8 rekordów MPK',
    priorytet: TAGI.priorytet.sredni,
    rodzaj: TAGI.rodzaj.pozytywny,
  },
  {
    id: 'TC-329',
    nazwa: 'Zmiana adresu oddziału obejmuje komórki',
    priorytet: TAGI.priorytet.sredni,
    rodzaj: TAGI.rodzaj.pozytywny,
  },
  {
    id: 'TC-330',
    nazwa: 'Likwidacja oddziału nadaje status W likwidacji',
    priorytet: TAGI.priorytet.sredni,
    rodzaj: TAGI.rodzaj.pozytywny,
  },
] as const;

test.describe(
  'TS_46 – Zgłoszenie i parametryzacja oddziału',
  { tag: ['@TS_46', '@BR-PAR-01', '@BR-NUM-08', '@KO-12', '@KO-13', '@K-01'] },
  () => {
    for (const przypadek of PRZYPADKI) {
      // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
      test(
        `${przypadek.id} ${przypadek.nazwa}`,
        { tag: [`@${przypadek.id}`, przypadek.priorytet, przypadek.rodzaj, TAGI.warstwa.e2e] },
        () => {
          test.fixme(true, ODDZIALY_POZA_UAT);
        },
      );
    }
  },
);

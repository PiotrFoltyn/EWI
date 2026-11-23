import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import { test } from '../../src/fixtures';

test.use({ rola: Rola.Administrator });

const BRAK_IMPORTU_SLOWNIKOW =
  'Dev 23.11.2026: zakładka „Słowniki” pokazuje słowniki SAP (Kod regionu, Kod spółki, Departamenty / biora, Rodzaj MPK, Typ jednostki, Typ jednostki / MPK) – importu słowników z pliku xlsx nie stwierdzono (do potwierdzenia w Playwright MCP). Brak też pliku testowego z arkuszami ZCO_T_CC_JO2 / ZCO_T_REG_CODE.';

const BRAK_SLOWNIKA_JO2 =
  'Dev 23.11.2026: brak słownika JO2 wśród zakładek „Słowniki” (K-09 – edytowalny jest tylko „Typ jednostki”).';

/** Przypadki TS_43 zablokowane na dev – identyfikator, nazwa, tagi kwalifikacji i powód. */
const PRZYPADKI = [
  {
    id: 'TC-308',
    nazwa: 'Import słowników SAP z pliku xlsx',
    priorytet: TAGI.priorytet.sredni,
    rodzaj: TAGI.rodzaj.pozytywny,
    regresja: true,
    powod: BRAK_IMPORTU_SLOWNIKOW,
  },
  {
    id: 'TC-309',
    nazwa: 'Arkusz o nieznanej nazwie tabeli',
    priorytet: TAGI.priorytet.niski,
    rodzaj: TAGI.rodzaj.negatywny,
    regresja: false,
    powod: BRAK_IMPORTU_SLOWNIKOW,
  },
  {
    id: 'TC-310',
    nazwa: 'Słownik JO2 zasilony z Alnovy',
    priorytet: TAGI.priorytet.sredni,
    rodzaj: TAGI.rodzaj.pozytywny,
    regresja: true,
    powod: BRAK_SLOWNIKA_JO2,
  },
  {
    id: 'TC-311',
    nazwa: 'Kod JO2 spoza formatu dwóch cyfr',
    priorytet: TAGI.priorytet.niski,
    rodzaj: TAGI.rodzaj.negatywny,
    regresja: false,
    powod: BRAK_SLOWNIKA_JO2,
  },
  {
    id: 'TC-312',
    nazwa: 'Nowa pozycja słownika na liście wyboru w parametryzacji',
    priorytet: TAGI.priorytet.niski,
    rodzaj: TAGI.rodzaj.pozytywny,
    regresja: false,
    powod: `${BRAK_SLOWNIKA_JO2} Na ekranie parametryzacji JO2 jest polem zablokowanym (bez listy).`,
  },
  {
    id: 'TC-313',
    nazwa: 'Nieaktywna pozycja słownika',
    priorytet: TAGI.priorytet.sredni,
    rodzaj: TAGI.rodzaj.pozytywny,
    regresja: false,
    powod:
      'Typ brzegowy. Słownik „Typ jednostki” zawiera typy regionalne, a nie typy jednostek (TS_09 / K-09) – „Typ jednostki” w formularzach i parametryzacji jest zablokowany, a jednostki z typem testowym nie da się przygotować.',
  },
] as const;

test.describe(
  'TS_43 – Import słowników SAP i słownik JO2',
  { tag: ['@TS_43', '@BR-SAP-02', '@BR-SAP-03', '@BR-SAP-06', '@KO-22'] },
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

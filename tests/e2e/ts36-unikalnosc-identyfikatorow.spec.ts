import { DEFEKT_ZAPISU_PARAMETRYZACJI } from '../../src/data/blokady';
import {
  dataZaDni,
  zbudujDaneZgloszenia,
  zbudujNumeryPs,
  zbudujNumeryTestowe,
} from '../../src/data/builders/zgloszenie.builder';
import * as ts36Dane from '../../src/data/json/ts36-unikalnosc-identyfikatorow.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs36 } from '../../src/data/types/parametryzacja.types';
import { expect, test } from '../../src/fixtures';
import { przejmijIOtworzParametryzacje, zlozUtworzenieJt } from '../../src/flows/obieg-zgloszenia.flow';
import type { DashboardPage } from '../../src/pages/dashboard.page';
import { EtykietaPola } from '../../src/pages/karta-jednostki.page';
import { type ParametryzacjaPage, PoleParametryzacji } from '../../src/pages/parametryzacja.page';
import { PodgladZgloszeniaPage, StatusZgloszenia } from '../../src/pages/podglad-zgloszenia.page';

const dane: DaneTs36 = ts36Dane;

const BRAK_JT_REGIONU_B = 'Blokada danych: brak aktywnej JT z regionem „B – bydgoski” na dev (25.11.2026).';

// Rola pliku: Administrator – zgłasza JT (P-38) i ją parametryzuje; TC-263 zgłasza w osobnym kontekście (`dashboardRoli`).
test.use({ rola: Rola.Administrator });

test.describe.configure({ mode: 'default', timeout: 300_000 });

const ZALOZENIE_WALIDACJI = {
  type: 'założenie',
  description:
    'Walidacje na ekranie parametryzacji nowej JT (zgłasza i obsługuje Administrator). Treści komunikatów nieustalone (P-04) – wzorce fragmentów w .json. Istniejąca JT: 69_Retencja_Reaktywna_RET_ODD_DKD (MPK Y1C10000, O-ZSI Y692, PS 9171) – tylko odczyt. Zgłoszenia zaakceptowane zostają na dev.',
};

/**
 * Administrator składa utworzenie JT niekosztowej, przejmuje je, akceptuje i otwiera parametryzację.
 * @param administrator - dashboard Administratora
 * @param doSprzatania - lista zgłoszeń do sprzątania (wycofanie przy błędzie przed akceptacją)
 * @param idPrzypadku - identyfikator przypadku
 * @returns ekran parametryzacji
 */
async function parametryzacjaNowejJt(
  administrator: DashboardPage,
  doSprzatania: string[],
  idPrzypadku: string,
): Promise<ParametryzacjaPage> {
  const { adres } = await zlozUtworzenieJt(administrator, dane.nowaJednostka, doSprzatania, idPrzypadku, false);
  return przejmijIOtworzParametryzacje(administrator, adres);
}

/** Przypadki formatów PS dopuszczalnych (BR-NUM-06) – klucz numeru z `zbudujNumeryPs`. */
const FORMATY_PS = [
  { id: 'TC-257', nazwa: 'PS w formacie 4 cyfr', klucz: 'czteroCyfrowy', priorytet: TAGI.priorytet.sredni },
  { id: 'TC-258', nazwa: 'PS w formacie 6 cyfr', klucz: 'szescioCyfrowy', priorytet: TAGI.priorytet.sredni },
  {
    id: 'TC-259',
    nazwa: 'PS w formacie 4 znaków alfanumerycznych',
    klucz: 'alfanumeryczny',
    priorytet: TAGI.priorytet.sredni,
  },
] as const;

test.describe(
  'TS_36 – Unikalność i format identyfikatorów MPK, PS i O-ZSI',
  {
    tag: ['@TS_36', '@BR-PAR-03', '@BR-NUM-06', '@BR-NUM-09', '@KO-6.4', '@KO-7.2', '@KO-8.2', '@KO-19'],
    annotation: ZALOZENIE_WALIDACJI,
  },
  () => {
    test(
      'TC-253 MPK już używany przez inną jednostkę',
      { tag: ['@TC-253', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);

        // Arrange
        const parametryzacja = await parametryzacjaNowejJt(dashboardPage, zgloszeniaDoWycofania, 'TC-253');
        await parametryzacja.wpiszNumery({ ...zbudujNumeryTestowe(), jo1: dane.istniejaca.jo1 });

        // Act
        await parametryzacja.sprobujZapisac();

        // Assert
        await expect(parametryzacja.komunikatZWzorcem(dane.wzorceKomunikatow.mpkUzywany)).toBeVisible();
        await expect(parametryzacja.page).toHaveURL(/Parameterization/);
      },
    );

    test(
      'TC-254 MPK zlikwidowanej jednostki nie może być użyty ponownie',
      {
        tag: ['@TC-254', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: {
          type: 'założenie',
          description:
            'Zlikwidowana JT = pierwsza z filtra Rejestru; JO1 = znaki 2–4 jej MPK (litera JO1 jak podpowiedź „Y” – gdy MPK ma inną literę, przypadek wymaga JT z literą Y).',
        },
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);

        // Arrange
        const rejestr = await dashboardPage.otworzRejestrJednostek();
        await rejestr.filtry.ustaw(dane.filtryZlikwidowanejJt);
        const karta = await rejestr.otworzKarte(0);
        const mpkZlikwidowanej = (await karta.pole(EtykietaPola.MpkGlowny).innerText()).trim();
        const parametryzacja = await parametryzacjaNowejJt(dashboardPage, zgloszeniaDoWycofania, 'TC-254');
        await parametryzacja.wpiszNumery({ ...zbudujNumeryTestowe(), jo1: mpkZlikwidowanej.slice(1, 4) });

        // Act
        await parametryzacja.sprobujZapisac();

        // Assert
        await expect(parametryzacja.komunikatZWzorcem(dane.wzorceKomunikatow.mpkZlikwidowanej)).toBeVisible();
        await expect(parametryzacja.page).toHaveURL(/Parameterization/);
      },
    );

    test(
      'TC-255 O-ZSI już używany',
      { tag: ['@TC-255', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);

        // Arrange
        const parametryzacja = await parametryzacjaNowejJt(dashboardPage, zgloszeniaDoWycofania, 'TC-255');
        await parametryzacja.wpiszNumery({ ...zbudujNumeryTestowe(), ozsi: dane.istniejaca.ozsi });

        // Act
        await parametryzacja.sprobujZapisac();

        // Assert
        await expect(parametryzacja.komunikatZWzorcem(dane.wzorceKomunikatow.ozsiUzywany)).toBeVisible();
        await expect(parametryzacja.page).toHaveURL(/Parameterization/);
      },
    );

    test(
      'TC-256 PS jednostki głównej już używany',
      { tag: ['@TC-256', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);

        // Arrange
        const parametryzacja = await parametryzacjaNowejJt(dashboardPage, zgloszeniaDoWycofania, 'TC-256');
        await parametryzacja.wpiszNumery(zbudujNumeryTestowe());
        await parametryzacja.pole(PoleParametryzacji.NrPs).fill(dane.istniejaca.ps);

        // Act
        await parametryzacja.sprobujZapisac();

        // Assert
        await expect(parametryzacja.komunikatZWzorcem(dane.wzorceKomunikatow.psUzywany)).toBeVisible();
        await expect(parametryzacja.page).toHaveURL(/Parameterization/);
      },
    );

    for (const format of FORMATY_PS) {
      test(
        `${format.id} ${format.nazwa}`,
        {
          tag: [`@${format.id}`, format.priorytet, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
          annotation: {
            type: 'założenie',
            description:
              'Wolny PS losowany przez builder (zamiast „0420” / „104205” / „A1B2” z przypadku – stałe wartości zajęłyby się po pierwszym przebiegu). Zakończenie tworzy JT na dev.',
          },
        },
        async ({ dashboardPage, zgloszeniaDoWycofania }) => {
          test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);

          // Arrange
          const ps = zbudujNumeryPs()[format.klucz];
          const parametryzacja = await parametryzacjaNowejJt(dashboardPage, zgloszeniaDoWycofania, format.id);
          await parametryzacja.wpiszNumery(zbudujNumeryTestowe());
          await parametryzacja.pole(PoleParametryzacji.NrPs).fill(ps);

          // Act
          await parametryzacja.zapisz();
          const podglad = new PodgladZgloszeniaPage(parametryzacja.page);
          await podglad.zakonczUtworzenie();

          // Assert
          const rejestr = await dashboardPage.otworzRejestrJednostek();
          await rejestr.wyszukaj(ps);
          await expect(rejestr.tabela.wiersze).toHaveCount(1);
          const karta = await rejestr.otworzKarte(0);
          await expect(karta.pole(EtykietaPola.Ps)).toHaveText(ps);
        },
      );
    }

    test(
      'TC-260 PS w niedozwolonym formacie 5 cyfr',
      { tag: ['@TC-260', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, '@P-44'] },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);

        // Arrange
        const parametryzacja = await parametryzacjaNowejJt(dashboardPage, zgloszeniaDoWycofania, 'TC-260');
        await parametryzacja.wpiszNumery(zbudujNumeryTestowe());
        await parametryzacja.pole(PoleParametryzacji.NrPs).fill(dane.psNiedozwolony);

        // Act
        await parametryzacja.sprobujZapisac();

        // Assert
        await expect(parametryzacja.komunikatZWzorcem(dane.wzorceKomunikatow.formatPs)).toBeVisible();
        await expect(parametryzacja.page).toHaveURL(/Parameterization/);
      },
    );

    test(
      'TC-261 MPK krótszy niż 8 znaków',
      {
        tag: ['@TC-261', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e],
        annotation: [
          { type: 'uwaga', description: 'Typ „Brzegowy” – oczekiwany wynik negatywny (zapis odrzucony).' },
          {
            type: 'założenie',
            description: 'Dev 23.11.2026: JO1 = podpowiedziana litera + 3 znaki do wpisania – „3 z 4 znaków” = 2 z 3.',
          },
        ],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);

        // Arrange
        const parametryzacja = await parametryzacjaNowejJt(dashboardPage, zgloszeniaDoWycofania, 'TC-261');
        await parametryzacja.wpiszNumery({ ...zbudujNumeryTestowe(), jo1: dane.jo1Niepelny });

        // Act
        await parametryzacja.sprobujZapisac();

        // Assert
        await expect(parametryzacja.kontener(PoleParametryzacji.Jo1)).toContainText(
          new RegExp(dane.wzorceKomunikatow.dlugoscMpk, 'i'),
        );
        await expect(parametryzacja.page).toHaveURL(/Parameterization/);
      },
    );

    test(
      'TC-262 Pierwszy znak O-ZSI różny od MPK',
      { tag: ['@TC-262', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, '@P-43'] },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);

        // Arrange
        const parametryzacja = await parametryzacjaNowejJt(dashboardPage, zgloszeniaDoWycofania, 'TC-262');
        const numery = zbudujNumeryTestowe();
        await parametryzacja.wpiszNumery({ ...numery, ozsi: `${dane.literaOzsiNiezgodna}${numery.ozsi.slice(1)}` });

        // Act
        await parametryzacja.sprobujZapisac();

        // Assert
        await expect(parametryzacja.komunikatZWzorcem(dane.wzorceKomunikatow.pierwszyZnakOzsi)).toBeVisible();
        await expect(parametryzacja.page).toHaveURL(/Parameterization/);
      },
    );

    test(
      'TC-263 Jednostka z historyczną literą regionu B',
      {
        tag: ['@TC-263', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@BR-NUM-09'],
        annotation: [
          { type: 'uwaga', description: 'Typ „Brzegowy” – oczekiwany wynik pozytywny (zgłoszenie przyjęte).' },
          {
            type: 'założenie',
            description:
              'JT regionu B = pierwsza aktywna JT bez otwartego zgłoszenia z filtrem Rejestru „Region: B – bydgoski” (opcja zweryfikowana 25.11.2026). Sprzątanie: `zgloszeniaDoZamkniecia`.',
          },
          {
            type: 'blokada',
            description:
              'Dev 25.11.2026: brak aktywnej JT z regionem „B – bydgoski” („Brak jednostek dla podanych kryteriów.”). Test pominięty (fixme) do czasu danych.',
          },
        ],
      },
      async ({ dashboardRoli, zgloszeniaDoZamkniecia }) => {
        test.fixme(true, BRAK_JT_REGIONU_B);

        // Arrange
        const uzytkownik = await dashboardRoli(Rola.Administrator);
        const zgloszenie = zbudujDaneZgloszenia('TC-263');

        // Act
        const { mpk, podglad } = await uzytkownik.zglosZmianeNazwyDlugiejWolnejJednostki(
          dane.filtryJtRegionuB,
          zgloszenie.nazwaDluga,
          zgloszenie.uzasadnienie,
          dataZaDni(dane.dniDoZmiany),
        );
        zgloszeniaDoZamkniecia.push(podglad.adres());

        // Assert
        expect(mpk).toMatch(new RegExp(`^${dane.literaRegionuB}`));
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        const rejestr = await uzytkownik.otworzRejestrJednostek();
        await rejestr.wyszukajJednostke(mpk);
      },
    );
  },
);

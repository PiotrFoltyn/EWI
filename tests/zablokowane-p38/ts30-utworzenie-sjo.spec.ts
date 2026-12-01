import { DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION } from '../../src/data/blokady';
import {
  OdpowiedzJednostekWewnetrznych,
  WariantJednostekWewnetrznych,
} from '../../src/components/jednostki-wewnetrzne.component';
import { type DaneZgloszeniaUtworzenia, zbudujDaneUtworzenia } from '../../src/data/builders/zgloszenie.builder';
import * as ts30Dane from '../../src/data/json/ts30-utworzenie-sjo.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs30 } from '../../src/data/types/zgloszenia.types';
import { expect, test } from '../../src/fixtures';
import type { DashboardPage } from '../../src/pages/dashboard.page';
import { StatusZgloszenia } from '../../src/pages/podglad-zgloszenia.page';
import type { ZgloszeniePage } from '../../src/pages/zgloszenie.page';

const dane: DaneTs30 = ts30Dane;

// Administrator – scenariusz nie sprawdza uprawnień (zasada: domyślnie konto Administratora, P-38).
test.use({ rola: Rola.Administrator });

test.describe.configure({ timeout: 180_000 });

const ZALOZENIE_FORMULARZA = {
  type: 'założenie',
  description:
    'Formularz SJO niezweryfikowany na dev: pola wspólne jak formularz JT (23.11.2026), sekcja jednostek wewnętrznych jak KOC (`JednostkiWewnetrzneComponent`, TS_29). Zarejestrowane zgłoszenia wycofuje `zgloszeniaDoWycofania`.',
};

/**
 * Otwiera formularz utworzenia SJO (kafelek „SJO”) i wypełnia pola wspólne (bez uzasadnienia).
 * @param dashboard - dashboard zgłaszającego (Administrator, P-38)
 * @param idPrzypadku - identyfikator przypadku
 * @returns formularz i dane zgłoszenia
 */
async function wypelnionyFormularzSjo(
  dashboard: DashboardPage,
  idPrzypadku: string,
): Promise<{ formularz: ZgloszeniePage } & DaneZgloszeniaUtworzenia> {
  const nowa = zbudujDaneUtworzenia(idPrzypadku, dane.nowaJednostka);
  const formularz = await dashboard.otworzFormularzUtworzeniaTypu(dane.typKafelka);
  await formularz.wypelnijNowaJednostke(nowa.jednostka);
  return { formularz, ...nowa };
}

test.describe(
  'TS_30 – Zgłoszenie utworzenia SJO',
  { tag: ['@TS_30', '@BR-ZGL-01', '@BR-ZGL-02', '@KO-1', '@KO-26.2'] },
  () => {
    test.fixme(true, DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION);

    test(
      'TC-220 Utworzenie SJO bez struktury wewnętrznej',
      {
        tag: [
          '@TC-220',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.smoke,
          TAGI.kwalifikacja.regresja,
        ],
        annotation: ZALOZENIE_FORMULARZA,
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const { formularz, uzasadnienie } = await wypelnionyFormularzSjo(dashboardPage, 'TC-220');
        await formularz.jednostkiWewnetrzne.odpowiedz(OdpowiedzJednostekWewnetrznych.Nie);

        // Act
        const podglad = await formularz.wyslij(uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await expect(podglad.daneZgloszenia).toContainText(podglad.wzorzecPola('Typ jednostki', dane.typJednostki));
      },
    );

    test(
      'TC-221 Utworzenie SJO z jednostką wewnętrzną',
      {
        tag: ['@TC-221', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: ZALOZENIE_FORMULARZA,
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const { formularz, jednostka, uzasadnienie } = await wypelnionyFormularzSjo(dashboardPage, 'TC-221');
        const nazwaWewnetrznej = `${jednostka.nazwaPelna} – JW 1`;
        const sekcja = formularz.jednostkiWewnetrzne;
        await sekcja.odpowiedz(OdpowiedzJednostekWewnetrznych.Tak);
        await sekcja.wybierzWariant(WariantJednostekWewnetrznych.DodajeTeraz);
        await sekcja.wypelnij(1, nazwaWewnetrznej);

        // Act
        const podglad = await formularz.wyslij(uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await expect(podglad.daneZgloszenia).toContainText(nazwaWewnetrznej);
        for (const pytanie of dane.pytaniaJednostkiWewnetrznej) {
          await expect(podglad.daneZgloszenia, `pytanie „${pytanie}”`).toContainText(pytanie);
        }
      },
    );

    test(
      'TC-222 Utworzenie SJO bez uzasadnienia',
      {
        tag: ['@TC-222', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e],
        annotation: ZALOZENIE_FORMULARZA,
      },
      async ({ dashboardPage }) => {
        // Arrange
        const { formularz } = await wypelnionyFormularzSjo(dashboardPage, 'TC-222');
        await formularz.jednostkiWewnetrzne.odpowiedz(OdpowiedzJednostekWewnetrznych.Nie);

        // Act
        await formularz.sprobujWyslac();

        // Assert
        await expect(formularz.komunikatWalidacji(dane.komunikatBrakuUzasadnienia)).toBeVisible();
        await expect(formularz.page).not.toHaveURL(/RequestId=[1-9]/);
      },
    );
  },
);

import { DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION } from '../../src/data/blokady';
import {
  OdpowiedzJednostekWewnetrznych,
  WariantJednostekWewnetrznych,
} from '../../src/components/jednostki-wewnetrzne.component';
import { type DaneZgloszeniaUtworzenia, zbudujDaneUtworzenia } from '../../src/data/builders/zgloszenie.builder';
import * as ts29Dane from '../../src/data/json/ts29-utworzenie-koc.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs29 } from '../../src/data/types/zgloszenia.types';
import { expect, test } from '../../src/fixtures';
import type { DashboardPage } from '../../src/pages/dashboard.page';
import { StatusZgloszenia } from '../../src/pages/podglad-zgloszenia.page';
import type { DaneNowejJednostki, ZgloszeniePage } from '../../src/pages/zgloszenie.page';

const dane: DaneTs29 = ts29Dane;

// Administrator – scenariusz nie sprawdza uprawnień (zasada: domyślnie konto Administratora, P-38).
test.use({ rola: Rola.Administrator });

test.describe.configure({ timeout: 180_000 });

const ZALOZENIE_FORMULARZA = {
  type: 'założenie',
  description:
    'Formularz KOC niezweryfikowany na dev: pola wspólne jak formularz JT (23.11.2026), sekcja jednostek wewnętrznych wg przypadków i [FIG] (`JednostkiWewnetrzneComponent`). Zarejestrowane zgłoszenia wycofuje `zgloszeniaDoWycofania`.',
};

/**
 * Otwiera formularz utworzenia KOC (kafelek „KOC”) i wypełnia pola wspólne.
 * @param dashboard - dashboard zgłaszającego (Administrator, P-38)
 * @param idPrzypadku - identyfikator przypadku
 * @param stale - stałe pola nowej jednostki (domyślnie z .json)
 * @returns formularz i dane zgłoszenia
 */
async function wypelnionyFormularzKoc(
  dashboard: DashboardPage,
  idPrzypadku: string,
  stale: DaneNowejJednostki = dane.nowaJednostka,
): Promise<{ formularz: ZgloszeniePage } & DaneZgloszeniaUtworzenia> {
  const nowa = zbudujDaneUtworzenia(idPrzypadku, stale);
  const formularz = await dashboard.otworzFormularzUtworzeniaTypu(dane.typKafelka);
  await formularz.wypelnijNowaJednostke(nowa.jednostka);
  await formularz.uzasadnienie.fill(nowa.uzasadnienie);
  return { formularz, ...nowa };
}

/**
 * Nazwa pełna n-tej jednostki wewnętrznej – pochodna nazwy KOC (unikalna).
 * @param nazwaKoc - nazwa pełna KOC
 * @param numer - numer jednostki wewnętrznej (od 1)
 * @returns nazwa jednostki wewnętrznej
 */
function nazwaJednostkiWewnetrznej(nazwaKoc: string, numer: number): string {
  return `${nazwaKoc} – JW ${numer}`;
}

test.describe(
  'TS_29 – Zgłoszenie utworzenia KOC z jednostkami wewnętrznymi i bez',
  { tag: ['@TS_29', '@BR-ZGL-01', '@BR-ZGL-02', '@BR-PAR-01', '@KO-1', '@KO-26.2', '@KO-26.3'] },
  () => {
    test.fixme(true, DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION);

    test(
      'TC-211 Utworzenie KOC bez jednostek wewnętrznych',
      {
        tag: [
          '@TC-211',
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
        const { formularz, uzasadnienie } = await wypelnionyFormularzKoc(dashboardPage, 'TC-211');
        await formularz.jednostkiWewnetrzne.odpowiedz(OdpowiedzJednostekWewnetrznych.Nie);

        // Act
        const podglad = await formularz.wyslij(uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await expect(podglad.page).toHaveURL(/RequestId=[1-9]\d*/);
        await expect(podglad.daneZgloszenia).not.toContainText(/Jednostk[ai] wewnętrzn/i);
      },
    );

    test(
      'TC-212 Utworzenie KOC z dwiema jednostkami wewnętrznymi dodanymi teraz',
      {
        tag: ['@TC-212', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: ZALOZENIE_FORMULARZA,
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const { formularz, jednostka, uzasadnienie } = await wypelnionyFormularzKoc(dashboardPage, 'TC-212');
        const sekcja = formularz.jednostkiWewnetrzne;
        await sekcja.odpowiedz(OdpowiedzJednostekWewnetrznych.Tak);
        await sekcja.wybierzWariant(WariantJednostekWewnetrznych.DodajeTeraz);
        await sekcja.wypelnij(1, nazwaJednostkiWewnetrznej(jednostka.nazwaPelna, 1));
        await sekcja.dodajKolejna();
        await sekcja.wypelnij(2, nazwaJednostkiWewnetrznej(jednostka.nazwaPelna, 2));

        // Act
        const podglad = await formularz.wyslij(uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        for (const numer of [1, 2]) {
          await expect(podglad.daneZgloszenia).toContainText(nazwaJednostkiWewnetrznej(jednostka.nazwaPelna, numer));
        }
      },
    );

    test(
      'TC-213 Utworzenie KOC z jednostkami wewnętrznymi dodawanymi później',
      {
        tag: ['@TC-213', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: ZALOZENIE_FORMULARZA,
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const { formularz, uzasadnienie } = await wypelnionyFormularzKoc(dashboardPage, 'TC-213');
        const sekcja = formularz.jednostkiWewnetrzne;
        await sekcja.odpowiedz(OdpowiedzJednostekWewnetrznych.Tak);
        await sekcja.wybierzWariant(WariantJednostekWewnetrznych.DodamPozniej);
        // Warunek przypadku: przy „dodam później” formularz nie pokazuje danych jednostek wewnętrznych.
        await expect(sekcja.jednostki).toHaveCount(0);

        // Act
        const podglad = await formularz.wyslij(uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await expect(podglad.daneZgloszenia).toContainText(/później/i);
      },
    );

    test(
      'TC-214 Utworzenie KOC z odpowiedzią Brak danych na obecnym etapie',
      {
        tag: ['@TC-214', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@P-40'],
        annotation: [
          ZALOZENIE_FORMULARZA,
          { type: 'uwaga', description: 'Typ „Brzegowy” – oczekiwany wynik pozytywny (zgłoszenie przechodzi).' },
        ],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const { formularz, uzasadnienie } = await wypelnionyFormularzKoc(dashboardPage, 'TC-214');
        await formularz.jednostkiWewnetrzne.odpowiedz(OdpowiedzJednostekWewnetrznych.BrakDanych);
        await expect(formularz.jednostkiWewnetrzne.jednostki).toHaveCount(0);

        // Act
        const podglad = await formularz.wyslij(uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
      },
    );

    test(
      'TC-215 Brak odpowiedzi na pytanie o jednostki wewnętrzne',
      {
        tag: ['@TC-215', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e],
        annotation: ZALOZENIE_FORMULARZA,
      },
      async ({ dashboardPage }) => {
        // Arrange
        const { formularz } = await wypelnionyFormularzKoc(dashboardPage, 'TC-215');

        // Act
        await formularz.sprobujWyslac();

        // Assert
        await expect(
          formularz.page.getByRole('main').getByText(new RegExp(dane.wzorzecKomunikatuWymaganego)).first(),
        ).toBeVisible();
        await expect(formularz.page).not.toHaveURL(/RequestId=[1-9]/);
      },
    );

    test(
      'TC-216 Jednostka wewnętrzna bez nazwy pełnej',
      {
        tag: ['@TC-216', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e],
        annotation: ZALOZENIE_FORMULARZA,
      },
      async ({ dashboardPage }) => {
        // Arrange
        const { formularz } = await wypelnionyFormularzKoc(dashboardPage, 'TC-216');
        const sekcja = formularz.jednostkiWewnetrzne;
        await sekcja.odpowiedz(OdpowiedzJednostekWewnetrznych.Tak);
        await sekcja.wybierzWariant(WariantJednostekWewnetrznych.DodajeTeraz);
        await sekcja.wypelnij(1, '');

        // Act
        await formularz.sprobujWyslac();

        // Assert
        await expect(sekcja.jednostka(1).getByText(new RegExp(dane.wzorzecKomunikatuWymaganego))).toBeVisible();
        await expect(formularz.page).not.toHaveURL(/RequestId=[1-9]/);
      },
    );

    test(
      'TC-217 Adres jednostki wewnętrznej podczytany z jednostki nadrzędnej',
      {
        tag: ['@TC-217', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: ZALOZENIE_FORMULARZA,
      },
      async ({ dashboardPage }) => {
        // Arrange
        const { adres, nrLokaluJednostkiWewnetrznej } = dane.tc217;
        const { formularz } = await wypelnionyFormularzKoc(dashboardPage, 'TC-217', {
          ...dane.nowaJednostka,
          ...adres,
        });
        const sekcja = formularz.jednostkiWewnetrzne;
        await sekcja.odpowiedz(OdpowiedzJednostekWewnetrznych.Tak);
        await sekcja.wybierzWariant(WariantJednostekWewnetrznych.DodajeTeraz);
        const jednostka = sekcja.jednostka(1);

        // Act
        await jednostka.getByRole('textbox', { name: /^Nr lokalu/ }).fill(nrLokaluJednostkiWewnetrznej);

        // Assert
        await expect(jednostka.getByRole('textbox', { name: /^Ulica/ })).toHaveValue(adres.ulica ?? '');
        await expect(jednostka.getByRole('textbox', { name: /^Nr budynku/ })).toHaveValue(adres.nrBudynku ?? '');
        await expect(jednostka.getByRole('textbox', { name: /^Kod pocztowy/ })).toHaveValue(adres.kodPocztowy ?? '');
        await expect(jednostka.getByRole('textbox', { name: /^Nr lokalu/ })).toHaveValue(nrLokaluJednostkiWewnetrznej);
        await expect(formularz.nrLokalu).toHaveValue('');
      },
    );

    test(
      'TC-218 Usunięcie dodanej jednostki wewnętrznej przed wysłaniem',
      {
        tag: ['@TC-218', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: ZALOZENIE_FORMULARZA,
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const { formularz, jednostka, uzasadnienie } = await wypelnionyFormularzKoc(dashboardPage, 'TC-218');
        const sekcja = formularz.jednostkiWewnetrzne;
        await sekcja.odpowiedz(OdpowiedzJednostekWewnetrznych.Tak);
        await sekcja.wybierzWariant(WariantJednostekWewnetrznych.DodajeTeraz);
        await sekcja.wypelnij(1, nazwaJednostkiWewnetrznej(jednostka.nazwaPelna, 1));
        await sekcja.dodajKolejna();
        await sekcja.wypelnij(2, nazwaJednostkiWewnetrznej(jednostka.nazwaPelna, 2));

        // Act
        await sekcja.usun(2);
        const podglad = await formularz.wyslij(uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await expect(podglad.daneZgloszenia).toContainText(nazwaJednostkiWewnetrznej(jednostka.nazwaPelna, 1));
        await expect(podglad.daneZgloszenia).not.toContainText(nazwaJednostkiWewnetrznej(jednostka.nazwaPelna, 2));
      },
    );

    test(
      'TC-219 Dodanie 12 jednostek wewnętrznych w jednym zgłoszeniu',
      {
        tag: ['@TC-219', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: [
          ZALOZENIE_FORMULARZA,
          { type: 'uwaga', description: 'Typ „Brzegowy” – brak limitu liczby jednostek wewnętrznych ([FIG]).' },
        ],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const { formularz, jednostka, uzasadnienie } = await wypelnionyFormularzKoc(dashboardPage, 'TC-219');
        const sekcja = formularz.jednostkiWewnetrzne;
        await sekcja.odpowiedz(OdpowiedzJednostekWewnetrznych.Tak);
        await sekcja.wybierzWariant(WariantJednostekWewnetrznych.DodajeTeraz);
        const numery = [...Array<number>(dane.liczbaJednostekTc219).keys()].map((indeks) => indeks + 1);
        await sekcja.wypelnij(1, nazwaJednostkiWewnetrznej(jednostka.nazwaPelna, 1));
        for (const numer of numery.slice(1)) {
          await sekcja.dodajKolejna();
          await sekcja.wypelnij(numer, nazwaJednostkiWewnetrznej(jednostka.nazwaPelna, numer));
        }

        // Act
        const podglad = await formularz.wyslij(uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        for (const numer of numery) {
          await expect(podglad.daneZgloszenia).toContainText(nazwaJednostkiWewnetrznej(jednostka.nazwaPelna, numer));
        }
      },
    );
  },
);

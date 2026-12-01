import { readFile } from 'node:fs/promises';
import * as path from 'node:path';
import { dataEwi } from '../../src/components/kalendarz.component';
import {
  type DaneZgloszeniaUtworzenia,
  dataZaDni,
  zbudujDaneUtworzenia,
  zbudujDaneZgloszenia,
} from '../../src/data/builders/zgloszenie.builder';
import * as ts28Dane from '../../src/data/json/ts28-utworzenie-jt.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs28 } from '../../src/data/types/zgloszenia.types';
import { expect, test } from '../../src/fixtures';
import { type DashboardPage, KolumnaKolejki } from '../../src/pages/dashboard.page';
import { StatusZgloszenia } from '../../src/pages/podglad-zgloszenia.page';
import type { ZgloszeniePage } from '../../src/pages/zgloszenie.page';

const dane: DaneTs28 = ts28Dane;

// Administrator – scenariusz nie sprawdza uprawnień (zasada: domyślnie konto Administratora, P-38).
test.use({ rola: Rola.Administrator });

test.describe.configure({ timeout: 180_000 });

const KATALOG_PLIKOW = path.join(__dirname, '../../src/data/pliki');

const ZALOZENIE_DANYCH = {
  type: 'założenie',
  description:
    'Nazwy i nr budynku nowej JT z datą i godziną (builder), obszar „Obszar Operacji”, pion „Brak”, adres z .json. Zarejestrowane zgłoszenia wycofuje fixture `zgloszeniaDoWycofania`; zgłoszeń „Akceptacja kosztów” nie da się wycofać – zostają.',
};

const DATA_UTWORZENIA_ZABLOKOWANA = {
  type: 'defekt',
  description:
    'Dev 23.11 i 25.11.2026: pole „Data utworzenia” zablokowane (`disabled`, wartość = dziś), a P-39 (rozstrzygnięte) – data nie tylko bieżąca. Test pominięty (fixme) do czasu poprawki.',
};

const DEFEKT_DATY_UTWORZENIA =
  'Defekt (P-39): „Data utworzenia” zablokowana – zawsze dziś (dev 25.11.2026). Po poprawce usuń fixme.';

/**
 * Kompletne dane nowej JT dla przypadku (stałe z .json + unikalne nazwy i nr budynku z buildera).
 * @param idPrzypadku - identyfikator przypadku
 * @returns dane do `wypelnijNowaJednostke` i uzasadnienia
 */
function daneNowejJt(idPrzypadku: string): DaneZgloszeniaUtworzenia {
  return zbudujDaneUtworzenia(idPrzypadku, dane.nowaJednostka);
}

/**
 * Otwiera formularz utworzenia JT i wypełnia go kompletnie (koszty „Nie”, bez wysyłki).
 * @param dashboard - dashboard zgłaszającego
 * @param idPrzypadku - identyfikator przypadku
 * @returns formularz, dane jednostki i uzasadnienie
 */
async function wypelnionyFormularz(
  dashboard: DashboardPage,
  idPrzypadku: string,
): Promise<{ formularz: ZgloszeniePage } & DaneZgloszeniaUtworzenia> {
  const nowa = daneNowejJt(idPrzypadku);
  const formularz = await dashboard.otworzFormularzUtworzeniaJt();
  await formularz.wypelnijNowaJednostke(nowa.jednostka);
  return { formularz, ...nowa };
}

test.describe(
  'TS_28 – Zgłoszenie utworzenia jednostki technicznej',
  { tag: ['@TS_28', '@BR-ZGL-01', '@BR-ZGL-02', '@BR-ZGL-05', '@BR-PAR-04', '@KO-1'] },
  () => {
    test(
      'TC-202 Utworzenie JT niekosztowej',
      {
        tag: [
          '@TC-202',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.smoke,
          TAGI.kwalifikacja.regresja,
        ],
        annotation: [
          ZALOZENIE_DANYCH,
          {
            type: 'założenie',
            description:
              'Dev 23.11.2026: rodzaj „Dodanie” z przypadku to w formularzu i „Moje zgłoszenia” „Utworzenie”, na podglądzie „Dodanie nowej jednostki”. Unikalny numer = RequestId w adresie podglądu.',
          },
        ],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const { formularz, jednostka, uzasadnienie } = await wypelnionyFormularz(dashboardPage, 'TC-202');
        await formularz.ustawEwidencjeKosztow(false);

        // Act
        const podglad = await formularz.wyslij(uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await expect(podglad.daneZgloszenia).toContainText(
          podglad.wzorzecPola(dane.etykiety.rodzajZgloszenia, dane.rodzajWPodgladzie),
        );
        await dashboardPage.goto();
        await dashboardPage.poWczytaniuKolejek();
        await dashboardPage.sortujMojeZgloszeniaOdNajnowszych();
        const wiersz = dashboardPage.wierszMojegoZgloszenia(jednostka.nazwaPelna);
        await expect(wiersz).toHaveCount(1);
        await expect(dashboardPage.komorkaKolejki(wiersz, KolumnaKolejki.RodzajZgloszenia)).toHaveText(
          dane.rodzajWMoichZgloszeniach,
        );
        await expect(dashboardPage.komorkaKolejki(wiersz, KolumnaKolejki.TypJednostki)).toHaveText(dane.typJt);
      },
    );

    test(
      'TC-203 Utworzenie JT kosztowej kieruje do akceptacji kosztów',
      {
        tag: ['@TC-203', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          ZALOZENIE_DANYCH,
          {
            type: 'założenie',
            description:
              'Informacja przed wysłaniem: „Akceptujący koszty – Zgłoszenie trafi najpierw do akceptującego koszty, a po akceptacji do administratora.” (dev 23.11.2026). Kolejka administratora sprawdzana w sesji Administratora.',
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        // Arrange
        const { formularz, jednostka, uzasadnienie, uzasadnienieKosztow } = await wypelnionyFormularz(
          dashboardPage,
          'TC-203',
        );
        await formularz.ustawEwidencjeKosztow(true, uzasadnienieKosztow);
        // Warunek przypadku: formularz informuje o akceptacji kosztów jeszcze przed wysłaniem.
        await expect(formularz.informacjaAkceptacjiKosztow).toBeVisible();

        // Act
        const podglad = await formularz.wyslij(uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());

        // Assert
        await expect(podglad.status(StatusZgloszenia.AkceptacjaKosztow)).toBeVisible();
        const administrator = await dashboardRoli(Rola.Administrator);
        await administrator.poWczytaniuKolejek();
        await administrator.wyszukajWKolejce(jednostka.nazwaPelna);
        // Kolejka przefiltrowana frazą – wiersze innych zgłoszeń znikają; dopiero wtedy brak wiersza coś znaczy.
        await expect(administrator.wierszeKolejki.filter({ hasNotText: jednostka.nazwaPelna })).toHaveCount(0);
        await expect(administrator.wierszKolejki(jednostka.nazwaPelna)).toHaveCount(0);
      },
    );

    test(
      'TC-204 Brak uzasadnienia kosztów przy odpowiedzi Tak',
      {
        tag: ['@TC-204', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e],
        annotation: ZALOZENIE_DANYCH,
      },
      async ({ dashboardPage }) => {
        // Arrange
        const { formularz, uzasadnienie } = await wypelnionyFormularz(dashboardPage, 'TC-204');
        await formularz.ustawEwidencjeKosztow(true);
        await formularz.uzasadnienie.fill(uzasadnienie);

        // Act
        await formularz.sprobujWyslac();

        // Assert
        await expect(formularz.komunikatWalidacji(dane.komunikaty.uzasadnienieKosztow)).toBeVisible();
        await expect(formularz.page).not.toHaveURL(/RequestId=[1-9]/);
        await expect(formularz.uzasadnienieKosztow).toBeEmpty();
      },
    );

    test(
      'TC-205 Sekcja kosztów ukryta przy odpowiedzi Nie',
      { tag: ['@TC-205', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e] },
      async ({ dashboardPage }) => {
        // Arrange
        const formularz = await dashboardPage.otworzFormularzUtworzeniaJt();
        // Najpierw „Tak” – sekcja kosztów widoczna, więc jej zniknięcie po „Nie” jest zmianą stanu.
        await formularz.ustawEwidencjeKosztow(true);
        await expect(formularz.uzasadnienieKosztow).toBeVisible();

        // Act
        await formularz.ustawEwidencjeKosztow(false);

        // Assert
        await expect(formularz.uzasadnienieKosztow).toBeHidden();
        await expect(formularz.etykietaZalacznikaKosztow).toBeHidden();
        await expect(formularz.informacjaAkceptacjiKosztow).toBeHidden();
      },
    );

    test(
      'TC-206 Wysłanie zgłoszenia bez pól obowiązkowych',
      {
        tag: ['@TC-206', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: {
          type: 'założenie',
          description:
            'Komunikaty pól (dev 23.11.2026): „Podaj nazwę pełną jednostki.”, „Wybierz obszar.”, „Podaj ulicę.”, „Podaj kod pocztowy w formacie 00-000.”. „Moje zgłoszenia” sprawdzane po unikalnej nazwie krótkiej.',
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        const { jednostka, uzasadnienie } = daneNowejJt('TC-206');
        const formularz = await dashboardPage.otworzFormularzUtworzeniaJt();
        await formularz.wypelnijNowaJednostke({
          ...jednostka,
          nazwaPelna: undefined,
          obszar: undefined,
          // „Pion” jest zablokowany do wyboru obszaru (dev 25.11.2026).
          pion: undefined,
          ulica: undefined,
          kodPocztowy: undefined,
        });
        await formularz.uzasadnienie.fill(uzasadnienie);

        // Act
        await formularz.sprobujWyslac();

        // Assert
        const { nazwaPelna, obszar, ulica, kodPocztowy } = dane.komunikaty;
        for (const komunikat of [nazwaPelna, obszar, ulica, kodPocztowy]) {
          await expect(formularz.komunikatWalidacji(komunikat), komunikat).toBeVisible();
        }
        await expect(formularz.page).not.toHaveURL(/RequestId=[1-9]/);
        await dashboardPage.goto();
        await dashboardPage.poWczytaniuKolejek();
        await dashboardPage.sortujMojeZgloszeniaOdNajnowszych();
        await expect(dashboardPage.wierszMojegoZgloszenia(jednostka.nazwaKrotka)).toHaveCount(0);
      },
    );

    test(
      'TC-207 Region i typ jednostki podstawiają się automatycznie',
      { tag: ['@TC-207', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e] },
      async ({ dashboardPage }) => {
        // Arrange
        // Formularz otwierany w Act.

        // Act
        const formularz = await dashboardPage.otworzFormularzUtworzeniaJt();

        // Assert
        await expect(formularz.region).toHaveValue(dane.regionJt);
        await expect(formularz.region).toBeDisabled();
        await expect(formularz.typJednostki.getByRole('option', { name: dane.typJt, selected: true })).toHaveCount(1);
        await expect(formularz.typJednostki).toBeDisabled();
      },
    );

    test(
      'TC-208 Jednostka bezpośrednio pod obszarem – pion „brak”',
      {
        tag: ['@TC-208', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: [
          ZALOZENIE_DANYCH,
          {
            type: 'założenie',
            description:
              'Dev 25.11.2026: opcja „Poza pionem” (wcześniej „Brak”) jest domyślna; podgląd pokazuje ją w ścieżce struktury jako „Obszar: <obszar> › Poza pionem › <nazwa>” (23.11: „Pion: —”).',
          },
        ],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const { formularz, uzasadnienie } = await wypelnionyFormularz(dashboardPage, 'TC-208');
        await formularz.pion.selectOption(dane.pionBrak);

        // Act
        const podglad = await formularz.wyslij(uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await expect(podglad.daneZgloszenia).toContainText(
          `Obszar: ${dane.nowaJednostka.obszar ?? ''} › ${dane.prezentacjaPionuBrak} › `,
        );
      },
    );

    test(
      'TC-209 Nazwa krótka o długości 20 znaków przy utworzeniu',
      {
        tag: ['@TC-209', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: ZALOZENIE_DANYCH,
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const { formularz, uzasadnienie } = await wypelnionyFormularz(dashboardPage, 'TC-209');
        const nazwaKrotka = zbudujDaneZgloszenia('TC-209').nazwaKrotkaMaksymalna;
        expect(nazwaKrotka).toHaveLength(20);
        await formularz.nazwaKrotka.fill(nazwaKrotka);

        // Act
        const podglad = await formularz.wyslij(uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await expect(podglad.daneZgloszenia).toContainText(podglad.wzorzecPola(dane.etykiety.nazwaKrotka, nazwaKrotka));
      },
    );

    test(
      'TC-210 Załącznik dla akceptującego koszty',
      {
        tag: ['@TC-210', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: ZALOZENIE_DANYCH,
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        // Arrange
        const { formularz, uzasadnienie, uzasadnienieKosztow } = await wypelnionyFormularz(dashboardPage, 'TC-210');
        await formularz.ustawEwidencjeKosztow(true, uzasadnienieKosztow);
        await formularz.dodajZalacznikKosztow(path.join(KATALOG_PLIKOW, dane.plikZalacznika));
        await expect(formularz.zalacznik(dane.plikZalacznika)).toBeVisible();
        const podglad = await formularz.wyslij(uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());
        const akceptujacy = await dashboardRoli(Rola.Administrator); // P-38: akceptujący = Administrator

        // Act
        const widokAkceptujacego = await akceptujacy.otworzZgloszenie(podglad.adres());
        const pobrany = await widokAkceptujacego.pobierzZalacznik();

        // Assert
        expect(pobrany.suggestedFilename()).toBe(dane.plikZalacznika);
        const zawartoscPobrana = await readFile(await pobrany.path());
        const zawartoscOryginalu = await readFile(path.join(KATALOG_PLIKOW, dane.plikZalacznika));
        expect(zawartoscPobrana.equals(zawartoscOryginalu)).toBe(true);
      },
    );

    for (const { id, nazwa, dni } of [
      { id: 'TC-359', nazwa: 'Data utworzenia wcześniejsza niż bieżąca', dni: dane.dniDataWsteczna },
      { id: 'TC-360', nazwa: 'Data utworzenia późniejsza niż bieżąca', dni: dane.dniDataPrzyszla },
    ]) {
      test(
        `${id} ${nazwa}`,
        {
          tag: [`@${id}`, TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@P-39'],
          annotation: [ZALOZENIE_DANYCH, DATA_UTWORZENIA_ZABLOKOWANA],
        },
        async ({ dashboardPage, zgloszeniaDoWycofania }) => {
          test.fixme(true, DEFEKT_DATY_UTWORZENIA);

          // Arrange
          const { formularz, uzasadnienie } = await wypelnionyFormularz(dashboardPage, id);
          const dataUtworzenia = dataZaDni(dni);
          // Szybka, czytelna porażka zamiast czekania na kalendarz, który się nie otwiera (dev 25.11.2026: pole `disabled`).
          await expect(formularz.dataUtworzenia.pole, 'pole „Data utworzenia” dostępne (P-39)').toBeEnabled();
          await formularz.dataUtworzenia.ustaw(dataUtworzenia);

          // Act
          const podglad = await formularz.wyslij(uzasadnienie);
          zgloszeniaDoWycofania.push(podglad.adres());

          // Assert
          await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
          await expect(podglad.daneZgloszenia).toContainText(
            podglad.wzorzecPola(dane.etykiety.dataUtworzenia, dataEwi(dataUtworzenia)),
          );
        },
      );
    }
  },
);

import * as ts21Dane from '../../src/data/json/ts21-odrzucenie-zgloszenia.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs21 } from '../../src/data/types/zgloszenia.types';
import { expect, test } from '../../src/fixtures';
import { przejmij, zlozLikwidacje, zlozZmiane } from '../../src/flows/obieg-zgloszenia.flow';
import { EtykietaPola } from '../../src/pages/karta-jednostki.page';
import { StatusZgloszenia } from '../../src/pages/podglad-zgloszenia.page';
import { PoleZmiany } from '../../src/pages/zgloszenie.page';
import { dataZaDni, zbudujDaneZgloszenia } from '../../src/data/builders/zgloszenie.builder';

const dane: DaneTs21 = ts21Dane;

// Odrzuca Administrator; zgłoszenia składa Użytkownik podstawowy w osobnym kontekście (`dashboardRoli`).
test.use({ rola: Rola.Administrator });

// Testy po kolei: zgłoszenie blokuje jednostkę, a równoległe testy wybrałyby tę samą wolną JT (jak TS_18 – TS_20).
test.describe.configure({ mode: 'default', timeout: 240_000 });

const ZALOZENIE_DANYCH = {
  type: 'założenie',
  description:
    'Zgłoszenie składa Użytkownik podstawowy dla pierwszej aktywnej JT bez otwartego zgłoszenia (wartości z datą i godziną); Administrator je przejmuje. Odrzucone zgłoszenie nie wymaga sprzątania; pozostałe zamyka fixture `zgloszeniaDoZamkniecia`.',
};

const ZALOZENIE_OKNA = {
  type: 'założenie',
  description:
    'Dev 23.11.2026: okno „Odrzucenie zgłoszenia” (nie „Odrzucić zgłoszenie?”), pole „Komentarz” (nie „Uzasadnienie odrzucenia”), przycisk „Odrzuć” (nie „Odrzuć zgłoszenie”). Pusty komentarz → „Wpisz komentarz.”.',
};

test.describe('TS_21 – Odrzucenie zgłoszenia', { tag: ['@TS_21', '@BR-ZGL-03', '@KO-2.4'] }, () => {
  test(
    'TC-146 Odrzucenie zgłoszenia z uzasadnieniem',
    {
      tag: [
        '@TC-146',
        TAGI.priorytet.wysoki,
        TAGI.rodzaj.pozytywny,
        TAGI.warstwa.e2e,
        TAGI.kwalifikacja.smoke,
        TAGI.kwalifikacja.regresja,
      ],
      annotation: [
        ZALOZENIE_DANYCH,
        ZALOZENIE_OKNA,
        {
          type: 'założenie',
          description:
            'Dev 23.11.2026: zgłaszający widzi uzasadnienie odrzucenia tylko w „Historii zgłoszenia” (zdarzenie „W realizacji → Odrzucone”, kolumna „Komentarz”) – bez bloku komentarza nad danymi. „Znika z kolejki” = brak wiersza jednostki w kolejce „Zgłoszenia do obsługi” po wyszukaniu nazwy.',
        },
      ],
    },
    async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
      // Arrange
      const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
      const { adres, jednostka } = await zlozLikwidacje(
        uzytkownik,
        dane.filtryAktywnejJt,
        zgloszeniaDoZamkniecia,
        'TC-146',
        dane.dniDoLikwidacji,
      );
      const podglad = await przejmij(dashboardPage, adres);
      await podglad.otworzOdrzucenie();

      // Act
      await podglad.sprobujOdrzucic(dane.uzasadnienieOdrzucenia);

      // Assert
      await expect(podglad.komunikat).toContainText(dane.komunikatOdrzucenia);
      await expect(podglad.status(StatusZgloszenia.Odrzucone)).toBeVisible();

      const widokZglaszajacego = await uzytkownik.otworzZgloszenie(adres);
      await expect(widokZglaszajacego.status(StatusZgloszenia.Odrzucone)).toBeVisible();
      await expect(
        widokZglaszajacego.wierszeHistorii(dane.zdarzenieOdrzucenia).filter({ hasText: dane.uzasadnienieOdrzucenia }),
      ).toHaveCount(1);

      await dashboardPage.goto();
      await dashboardPage.poWczytaniuKolejek();
      await dashboardPage.wyszukajWKolejce(jednostka.nazwaPelna);
      // Kolejka przefiltrowana – przed asercją braku czekamy, aż zniknie wiersz innej jednostki, jeśli był.
      await expect(dashboardPage.wierszeKolejki.filter({ hasNotText: jednostka.nazwaPelna })).toHaveCount(0);
      await expect(dashboardPage.wierszeKolejkiJednostki(jednostka.nazwaPelna)).toHaveCount(0);
    },
  );

  test(
    'TC-147 Odrzucenie bez uzasadnienia',
    {
      tag: ['@TC-147', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
      annotation: [ZALOZENIE_DANYCH, ZALOZENIE_OKNA],
    },
    async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
      // Arrange
      const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
      const { adres } = await zlozZmiane(
        uzytkownik,
        dane.filtryAktywnejJt,
        zgloszeniaDoZamkniecia,
        'TC-147',
        dane.dniDoZmiany,
      );
      const podglad = await przejmij(dashboardPage, adres);
      await podglad.otworzOdrzucenie();

      // Act
      await podglad.sprobujOdrzucic('');

      // Assert
      await expect(podglad.oknoOdrzucenia.getByText(dane.komunikatBrakuKomentarza, { exact: true })).toBeVisible();
      await expect(podglad.oknoOdrzucenia).toBeVisible();
      await expect(podglad.status(StatusZgloszenia.WRealizacji)).toBeVisible();
      await expect(podglad.wierszeHistorii(dane.zdarzenieOdrzucenia)).toHaveCount(0);
    },
  );

  test(
    'TC-148 Brak akcji na odrzuconym zgłoszeniu',
    {
      tag: ['@TC-148', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
      annotation: [
        ZALOZENIE_DANYCH,
        { type: 'założenie', description: 'Dev 23.11.2026: odrzucone zgłoszenie nie ma żadnego przycisku akcji.' },
      ],
    },
    async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
      // Arrange
      const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
      const { adres } = await zlozZmiane(
        uzytkownik,
        dane.filtryAktywnejJt,
        zgloszeniaDoZamkniecia,
        'TC-148',
        dane.dniDoZmiany,
      );
      await (await przejmij(dashboardPage, adres)).odrzuc(dane.uzasadnienieOdrzucenia);

      // Act
      const widokZglaszajacego = await uzytkownik.otworzZgloszenie(adres);
      const widokAdministratora = await dashboardPage.otworzZgloszenie(adres);

      // Assert
      for (const podglad of [widokZglaszajacego, widokAdministratora]) {
        // Status wczytany – dopiero wtedy brak akcji coś znaczy.
        await expect(podglad.status(StatusZgloszenia.Odrzucone)).toBeVisible();
        await expect(podglad.przyciskPopraw).toHaveCount(0);
        await expect(podglad.przyciskWycofaj).toHaveCount(0);
        await expect(podglad.przyciskPrzejmij).toHaveCount(0);
        await expect(podglad.akcjeDecyzji).toHaveCount(0);
        await expect(podglad.przyciskiAkcji).toHaveCount(0);
      }
    },
  );

  test(
    'TC-149 Jednostka po odrzuconej likwidacji pozostaje aktywna',
    {
      tag: ['@TC-149', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
      annotation: ZALOZENIE_DANYCH,
    },
    async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
      // Arrange
      const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
      const { adres, jednostka } = await zlozLikwidacje(
        uzytkownik,
        dane.filtryAktywnejJt,
        zgloszeniaDoZamkniecia,
        'TC-149',
        dane.dniDoLikwidacji,
      );
      await (await przejmij(dashboardPage, adres)).odrzuc(dane.uzasadnienieOdrzucenia);
      const rejestr = await uzytkownik.otworzRejestrJednostek();

      // Act
      const karta = await rejestr.otworzKarteJednostki(jednostka.mpk);

      // Assert
      await expect(karta.znacznikiNaglowka.filter({ hasText: dane.statusJednostkiAktywna })).toHaveCount(1);
      await expect(karta.pole(EtykietaPola.NazwaPelna)).toHaveText(jednostka.nazwaPelna);
      await expect(karta.pole(EtykietaPola.NazwaDluga)).toHaveText(jednostka.nazwaDluga);
      await expect(karta.etykietaPola(EtykietaPola.DataLikwidacji)).toHaveCount(0);
    },
  );

  test(
    'TC-150 Nowe zgłoszenie po odrzuceniu poprzedniego',
    {
      tag: ['@TC-150', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@PO-24'],
      annotation: [
        ZALOZENIE_DANYCH,
        {
          type: 'uwaga',
          description: 'Typ „Brzegowy” – oczekiwany wynik pozytywny (odrzucone nie blokuje jednostki).',
        },
      ],
    },
    async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
      // Arrange
      const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
      const { adres, mpk } = await zlozZmiane(
        uzytkownik,
        dane.filtryAktywnejJt,
        zgloszeniaDoZamkniecia,
        'TC-150',
        dane.dniDoZmiany,
      );
      await (await przejmij(dashboardPage, adres)).odrzuc(dane.uzasadnienieOdrzucenia);
      const karta = await (await uzytkownik.otworzRejestrJednostek()).otworzKarteJednostki(mpk);
      const noweZgloszenie = zbudujDaneZgloszenia('TC-150 NOWE');
      const formularz = await karta.zglosZmiane();
      await formularz.zmien(PoleZmiany.NazwaDluga, noweZgloszenie.nazwaDluga);
      await formularz.kalendarz.ustaw(dataZaDni(dane.dniDoZmiany));

      // Act
      const podglad = await formularz.wyslij(noweZgloszenie.uzasadnienie);
      zgloszeniaDoZamkniecia.push(podglad.adres());

      // Assert
      await expect(podglad.page).not.toHaveURL(adres);
      await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
    },
  );
});

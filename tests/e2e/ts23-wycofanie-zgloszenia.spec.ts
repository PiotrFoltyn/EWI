import { dataIso } from '../../src/components/kalendarz.component';
import { dataZaDni, zbudujDaneZgloszenia } from '../../src/data/builders/zgloszenie.builder';
import * as ts23Dane from '../../src/data/json/ts23-wycofanie-zgloszenia.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs23 } from '../../src/data/types/zgloszenia.types';
import { expect, test } from '../../src/fixtures';
import { przejmij, przejmijIZwroc, zlozLikwidacje, zlozZmiane } from '../../src/flows/obieg-zgloszenia.flow';
import { KafelekZgloszen } from '../../src/pages/dashboard.page';
import { EtykietaPola } from '../../src/pages/karta-jednostki.page';
import { StatusZgloszenia } from '../../src/pages/podglad-zgloszenia.page';
import { PoleZmiany } from '../../src/pages/zgloszenie.page';

const dane: DaneTs23 = ts23Dane;

// Wycofuje zgłaszający (Użytkownik podstawowy, `dashboardRoli`); Administrator przejmuje/zwraca i sprawdza kolejkę.
test.use({ rola: Rola.Administrator });

// Testy po kolei: zgłoszenia blokują jednostki, a licznik „Do przejęcia” zmienia się z każdym zgłoszeniem.
test.describe.configure({ mode: 'default', timeout: 240_000 });

const ZALOZENIE_DANYCH = {
  type: 'założenie',
  description:
    'Zgłoszenie składa Użytkownik podstawowy dla pierwszej aktywnej JT bez otwartego zgłoszenia (wartości z datą i godziną). Wycofane nie wymaga sprzątania; pozostałe zamyka fixture `zgloszeniaDoZamkniecia`.',
};

const ZALOZENIE_OKNA = {
  type: 'założenie',
  description:
    'Dev 23.11.2026: okno „Wycofanie zgłoszenia” (nie „Wycofać zgłoszenie?”), treść „Czy na pewno chcesz wycofać zgłoszenie? Komentarz jest opcjonalny.”, przyciski „Anuluj” / „Wycofaj” – bez „X”.',
};

test.describe(
  'TS_23 – Wycofanie zgłoszenia przez zgłaszającego',
  { tag: ['@TS_23', '@BR-ZGL-03', '@PO-27', '@KO-2.4'] },
  () => {
    test(
      'TC-163 Wycofanie zgłoszenia w statusie „Zarejestrowane”',
      {
        tag: [
          '@TC-163',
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
            type: 'do analizy',
            description:
              'Dev 23.11.2026: okno nie informuje, że operacji nie można cofnąć. Asercja miękka (`expect.soft`) – reszta przypadku sprawdzana.',
          },
        ],
      },
      async ({ dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const loginZglaszajacego = await uzytkownik.zalogowanyLogin();
        const { adres } = await zlozZmiane(
          uzytkownik,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-163',
          dane.dniDoZmiany,
        );
        const podglad = await uzytkownik.otworzZgloszenie(adres);

        // Act
        await podglad.otworzWycofanie();
        const trescOkna = await podglad.oknoWycofania.innerText();
        await podglad.potwierdzWycofanie(dane.komentarzWycofania);

        // Assert
        expect
          .soft(trescOkna, 'okno informuje o nieodwracalności')
          .toMatch(new RegExp(dane.wzorzecNieodwracalnosci, 'i'));
        await expect(podglad.status(StatusZgloszenia.Wycofane)).toBeVisible();
        const wpis = podglad
          .wierszeHistorii(dane.zdarzenieWycofaniaZarejestrowanego)
          .filter({ hasText: loginZglaszajacego })
          .filter({ hasText: dataIso(dataZaDni(0)) });
        await expect(wpis).toHaveCount(1);
      },
    );

    test(
      'TC-164 Wycofanie zgłoszenia w statusie „Zwrócone do poprawy”',
      {
        tag: ['@TC-164', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [ZALOZENIE_DANYCH, ZALOZENIE_OKNA],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const { adres } = await zlozZmiane(
          uzytkownik,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-164',
          dane.dniDoZmiany,
        );
        await przejmijIZwroc(dashboardPage, adres, dane.komentarzZwrotu);
        const podglad = await uzytkownik.otworzZgloszenie(adres);
        await expect(podglad.status(StatusZgloszenia.ZwroconeDoPoprawy)).toBeVisible();

        // Act
        await podglad.wycofaj(dane.komentarzWycofania);

        // Assert
        await expect(podglad.status(StatusZgloszenia.Wycofane)).toBeVisible();
        await expect(podglad.wierszeHistorii(dane.zdarzenieWycofaniaZwroconego)).toHaveCount(1);
      },
    );

    test(
      'TC-165 Brak wycofania w statusie „W realizacji”',
      {
        tag: ['@TC-165', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: ZALOZENIE_DANYCH,
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const { adres } = await zlozZmiane(
          uzytkownik,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-165',
          dane.dniDoZmiany,
        );
        await przejmij(dashboardPage, adres);

        // Act
        const podglad = await uzytkownik.otworzZgloszenie(adres);

        // Assert
        await expect(podglad.status(StatusZgloszenia.WRealizacji)).toBeVisible();
        await expect(podglad.przyciskWycofaj).toHaveCount(0);
      },
    );

    test(
      'TC-166 Anulowanie okna wycofania',
      {
        tag: ['@TC-166', TAGI.priorytet.niski, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e],
        annotation: [
          ZALOZENIE_DANYCH,
          ZALOZENIE_OKNA,
          { type: 'założenie', description: 'Okno nie ma „X” – zamknięcie przyciskiem „Anuluj”.' },
        ],
      },
      async ({ dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const { adres } = await zlozZmiane(
          uzytkownik,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-166',
          dane.dniDoZmiany,
        );
        const podglad = await uzytkownik.otworzZgloszenie(adres);
        await podglad.otworzWycofanie();

        // Act
        await podglad.anulujWycofanie();

        // Assert
        // Ponowne otwarcie – stan z serwera, nie tylko zamknięte okno.
        const poAnulowaniu = await podglad.otworzPonownie();
        await expect(poAnulowaniu.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await expect(poAnulowaniu.przyciskWycofaj).toBeVisible();
        await expect(poAnulowaniu.wierszeHistorii(dane.zdarzenieWycofaniaZarejestrowanego)).toHaveCount(0);
      },
    );

    test(
      'TC-167 Wycofane zgłoszenie kończy proces',
      {
        tag: ['@TC-167', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          ZALOZENIE_DANYCH,
          {
            type: 'założenie',
            description:
              'P-32 (18.11): wycofanie kończy proces – zgłoszenia nie ma w kolejce „Zgłoszenia do obsługi” (dev 23.11.2026: kolejka nie pokazuje wycofanych), a podgląd Administratora nie ma akcji. Sprzeczne z PO-27 [BR] v0.8 – P-57.',
          },
          {
            type: 'uwaga',
            description:
              'Licznik „Do przejęcia” jest wspólny – zgłoszenie złożone w tym czasie przez inny test lub osobę zmieni wynik.',
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        await dashboardPage.poWczytaniuKolejek();
        const licznikPrzed = await dashboardPage.licznikKafelka(KafelekZgloszen.DoPrzejecia);
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const { adres, nazwaDluga } = await zlozZmiane(
          uzytkownik,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-167',
          dane.dniDoZmiany,
        );
        await (await uzytkownik.otworzZgloszenie(adres)).wycofaj(dane.komentarzWycofania);
        await dashboardPage.goto();
        await dashboardPage.poWczytaniuKolejek();

        // Act
        await dashboardPage.wyszukajWKolejce(nazwaDluga);

        // Assert
        await expect(dashboardPage.wierszKolejki(nazwaDluga)).toHaveCount(0);
        await expect.poll(() => dashboardPage.licznikKafelka(KafelekZgloszen.DoPrzejecia)).toBe(licznikPrzed);
        const podglad = await dashboardPage.otworzZgloszenie(adres);
        await expect(podglad.status(StatusZgloszenia.Wycofane)).toBeVisible();
        await expect(podglad.przyciskPrzejmij).toHaveCount(0);
        await expect(podglad.akcjeDecyzji).toHaveCount(0);
      },
    );

    test(
      'TC-168 Jednostka po wycofaniu zgłoszenia likwidacji',
      {
        tag: ['@TC-168', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: ZALOZENIE_DANYCH,
      },
      async ({ dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const { adres, jednostka } = await zlozLikwidacje(
          uzytkownik,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-168',
          dane.dniDoLikwidacji,
        );
        await (await uzytkownik.otworzZgloszenie(adres)).wycofaj(dane.komentarzWycofania);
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
      'TC-169 Nowe zgłoszenie po wycofaniu poprzedniego',
      {
        tag: ['@TC-169', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@PO-24'],
        annotation: [
          ZALOZENIE_DANYCH,
          {
            type: 'uwaga',
            description: 'Typ „Brzegowy” – oczekiwany wynik pozytywny (P-51: wycofane nie blokuje nowego zgłoszenia).',
          },
        ],
      },
      async ({ dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const { adres, mpk } = await zlozZmiane(
          uzytkownik,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-169',
          dane.dniDoZmiany,
        );
        await (await uzytkownik.otworzZgloszenie(adres)).wycofaj(dane.komentarzWycofania);
        const karta = await (await uzytkownik.otworzRejestrJednostek()).otworzKarteJednostki(mpk);
        const noweZgloszenie = zbudujDaneZgloszenia('TC-169 NOWE');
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
  },
);

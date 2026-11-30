import * as ts25Dane from '../../src/data/json/ts25-historia-zgloszenia.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs25 } from '../../src/data/types/zgloszenia.types';
import { expect, test } from '../../src/fixtures';
import { poprawIWyslij, przejmijIZaakceptuj, przejmijIZwroc, zlozZmiane } from '../../src/flows/obieg-zgloszenia.flow';
import type { DashboardPage } from '../../src/pages/dashboard.page';
import { KolumnaHistoriiZgloszenia } from '../../src/pages/podglad-zgloszenia.page';

const dane: DaneTs25 = ts25Dane;

// Obieg prowadzi Administrator (P-38): rola pliku i zgłaszający w osobnym kontekście (`dashboardRoli`).
test.use({ rola: Rola.Administrator });

// Testy po kolei: zgłoszenia blokują jednostki; pełny obieg trwa długo (dwa konteksty, realizacja).
test.describe.configure({ mode: 'default', timeout: 300_000 });

const ZALOZENIE_DANYCH = {
  type: 'założenie',
  description:
    'Zgłoszenie zmiany nazwy długiej składa Administrator (P-38, osobny kontekst) dla pierwszej aktywnej JT bez otwartego zgłoszenia. Pełny obieg kończy się realizacją – jednostka zostaje zmieniona na dev.',
};

const ZALOZENIE_ZDARZEN = {
  type: 'założenie',
  description:
    'Zdarzenia historii na dev (23.11.2026): „Złożenie zgłoszenia” i przejścia „<status> → <status>”; poprawa i ponowne wysłanie to jeden wpis „Zwrócone do poprawy → Zarejestrowane”, zakończenie = zapis realizacji. Data „RRRR-MM-DD GG:MM”, osoba = login.',
};

/**
 * Przeprowadza pełny obieg ze zwrotem: złożenie → przejęcie → zwrot → poprawa i ponowne wysłanie → przejęcie →
 * akceptacja → realizacja (zapis kończy zgłoszenie).
 * @param administrator - dashboard Administratora
 * @param zglaszajacy - dashboard zgłaszającego
 * @param doZamkniecia - lista zgłoszeń do zamknięcia po teście
 * @param idPrzypadku - identyfikator przypadku do unikalnych wartości
 * @returns adres zakończonego zgłoszenia
 */
async function przeprowadzPelnyObieg(
  administrator: DashboardPage,
  zglaszajacy: DashboardPage,
  doZamkniecia: string[],
  idPrzypadku: string,
): Promise<string> {
  const { adres } = await zlozZmiane(zglaszajacy, dane.filtryAktywnejJt, doZamkniecia, idPrzypadku, dane.dniDoZmiany);
  await przejmijIZwroc(administrator, adres, dane.komentarzZwrotu);
  await poprawIWyslij(zglaszajacy, adres, idPrzypadku);
  const zaakceptowane = await przejmijIZaakceptuj(administrator, adres);
  await (await zaakceptowane.przejdzDoZmianyDanych()).zapiszZmianyWJednostce();
  return adres;
}

test.describe(
  'TS_25 – Historia zgłoszenia i ślad audytowy',
  { tag: ['@TS_25', '@KO-2.3', '@KO-5.5', '@KO-18.1', '@KO-18.3', '@KO-18.4', '@KO-18.6'] },
  () => {
    test(
      'TC-185 Pełny przebieg sprawy w historii zgłoszenia',
      {
        tag: ['@TC-185', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [ZALOZENIE_DANYCH, ZALOZENIE_ZDARZEN],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.Administrator);
        const adres = await przeprowadzPelnyObieg(dashboardPage, uzytkownik, zgloszeniaDoZamkniecia, 'TC-185');

        // Act
        const podglad = await uzytkownik.otworzZgloszenie(adres);

        // Assert
        const liczbaWpisow = dane.zdarzeniaPelnegoObiegu.length;
        await expect(podglad.wpisyHistorii).toHaveCount(liczbaWpisow);
        await expect(podglad.komorkiHistorii(KolumnaHistoriiZgloszenia.Zdarzenie)).toHaveText(
          dane.zdarzeniaPelnegoObiegu,
        );
        await expect(podglad.komorkiHistorii(KolumnaHistoriiZgloszenia.Data)).toHaveText(
          Array<RegExp>(liczbaWpisow).fill(new RegExp(dane.wzorzecDatyZGodzina)),
        );
        // Osoba wypełniona – nie pusta i nie „—”.
        await expect(podglad.komorkiHistorii(KolumnaHistoriiZgloszenia.Osoba)).toHaveText(
          Array<RegExp>(liczbaWpisow).fill(/^(?!—$)\S.*$/),
        );
        await expect(
          podglad.wierszeHistorii(dane.zdarzeniaPelnegoObiegu[2] ?? '').filter({ hasText: dane.komentarzZwrotu }),
        ).toHaveCount(1);
      },
    );

    test(
      'TC-186 Autor czynności zgodny z kontem',
      {
        tag: ['@TC-186', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          ZALOZENIE_DANYCH,
          ZALOZENIE_ZDARZEN,
          {
            type: 'założenie',
            description:
              'Konto = login z powitania dashboardu („Dzień dobry, <login>”) – bez czytania .env. Pełny obieg, żeby sprawdzić czynności obu ról.',
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.Administrator);
        const loginAdministratora = await dashboardPage.zalogowanyLogin();
        const loginZglaszajacego = await uzytkownik.zalogowanyLogin();
        const adres = await przeprowadzPelnyObieg(dashboardPage, uzytkownik, zgloszeniaDoZamkniecia, 'TC-186');

        // Act
        const podglad = await dashboardPage.otworzZgloszenie(adres);

        // Assert
        const autorzy = [
          ...dane.zdarzeniaAdministratora.map((zdarzenie) => ({ zdarzenie, login: loginAdministratora })),
          ...dane.zdarzeniaZglaszajacego.map((zdarzenie) => ({ zdarzenie, login: loginZglaszajacego })),
        ];
        for (const { zdarzenie, login } of autorzy) {
          const wpisy = podglad.wierszeHistorii(zdarzenie);
          await expect(wpisy, `wpis „${zdarzenie}”`).not.toHaveCount(0);
          await expect(
            wpisy.filter({ hasNot: podglad.page.getByRole('gridcell', { name: login, exact: true }) }),
            `autor „${zdarzenie}” = ${login}`,
          ).toHaveCount(0);
        }
      },
    );

    test(
      'TC-187 Historia zgłoszenia nie jest edytowalna',
      {
        tag: ['@TC-187', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e],
        annotation: {
          type: 'założenie',
          description:
            'Zgłoszenie „Zarejestrowane” (wpis złożenia) wystarcza – sprawdzany brak kontrolek i niezmienność wpisów po próbie edycji (dwuklik, tekst, Delete). Sprzątanie: fixture `zgloszeniaDoZamkniecia`.',
        },
      },
      async ({ dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.Administrator);
        const { adres } = await zlozZmiane(
          uzytkownik,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-187',
          dane.dniDoZmiany,
        );
        const podglad = await uzytkownik.otworzZgloszenie(adres);
        await expect(podglad.wpisyHistorii.first()).toBeVisible();
        const wpisyPrzed = await podglad.wpisyHistorii.allTextContents();

        // Act
        await podglad.sprobujEdytowac(dane.zdarzeniaPelnegoObiegu[0] ?? '', dane.tekstEdycji);

        // Assert
        await expect(podglad.kontrolkiEdycjiHistorii).toHaveCount(0);
        await expect(podglad.wpisyHistorii).toHaveText(wpisyPrzed);
      },
    );
  },
);

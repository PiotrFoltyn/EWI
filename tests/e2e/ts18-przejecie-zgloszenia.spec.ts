import { dataEwi, dataPl } from '../../src/components/kalendarz.component';
import { dataZaDni, zbudujDaneZgloszenia } from '../../src/data/builders/zgloszenie.builder';
import * as ts18Dane from '../../src/data/json/ts18-przejecie-zgloszenia.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs18 } from '../../src/data/types/zgloszenia.types';
import { expect, test } from '../../src/fixtures';
import { type DashboardPage, KafelekZgloszen, KolumnaKolejki } from '../../src/pages/dashboard.page';
import { PodgladZgloszeniaPage, StatusZgloszenia } from '../../src/pages/podglad-zgloszenia.page';
import { RodzajZgloszenia } from '../../src/pages/zgloszenie.page';

const dane: DaneTs18 = ts18Dane;

// Obsługę prowadzi Administrator; zgłoszenia składa też Administrator (P-38) w osobnym kontekście (`dashboardRoli`).
test.use({ rola: Rola.Administrator });

// Testy po kolei: zgłoszenia blokują jednostki, a liczniki kolejki zmieniają się z każdym zgłoszeniem.
test.describe.configure({ mode: 'default', timeout: 240_000 });

const ZALOZENIE_DANYCH = {
  type: 'założenie',
  description:
    'Zgłoszenie składa Administrator (P-38, osobny kontekst) dla pierwszej aktywnej JT bez otwartego zgłoszenia (nazwa długa z datą i godziną). Po teście fixture zwraca przejęte zgłoszenie do poprawy, a zgłaszający je wycofuje.',
};

const JEDNO_KONTO_ADMINISTRATORA =
  'Na dev jest jedno konto „Administrator” (EWI_ADMINISTRATOR w .env) – przypadek wymaga drugiego administratora.';

/** Zgłoszenie złożone w Arrange przez Administratora (P-38, osobny kontekst). */
interface ZlozoneZgloszenie {
  adres: string;
  nazwaDluga: string;
  loginZglaszajacego: string;
}

/**
 * Administrator (P-38, osobny kontekst) zgłasza zmianę nazwy długiej wolnej JT; adres trafia do sprzątania.
 * @param dashboardRoli - fixture otwierający dashboard innej roli
 * @param doZamkniecia - lista zgłoszeń do zamknięcia po teście
 * @param idPrzypadku - identyfikator przypadku do unikalnych wartości
 * @returns adres, nowa nazwa długa i login zgłaszającego
 */
async function zlozZgloszenieUzytkownika(
  dashboardRoli: (rola: Rola) => Promise<DashboardPage>,
  doZamkniecia: string[],
  idPrzypadku: string,
): Promise<ZlozoneZgloszenie> {
  const uzytkownik = await dashboardRoli(Rola.Administrator);
  const loginZglaszajacego = await uzytkownik.zalogowanyLogin();
  const zgloszenie = zbudujDaneZgloszenia(idPrzypadku);
  const { podglad } = await uzytkownik.zglosZmianeNazwyDlugiejWolnejJednostki(
    dane.filtryAktywnejJt,
    zgloszenie.nazwaDluga,
    zgloszenie.uzasadnienie,
    dataZaDni(dane.dniDoZmiany),
  );
  doZamkniecia.push(podglad.adres());
  return { adres: podglad.adres(), nazwaDluga: zgloszenie.nazwaDluga, loginZglaszajacego };
}

/**
 * Otwiera podgląd zgłoszenia w kontekście dashboardu.
 * @param dashboard - dashboard zalogowanej roli
 * @param adres - adres podglądu
 * @returns załadowany podgląd
 */
async function otworzPodglad(dashboard: DashboardPage, adres: string): Promise<PodgladZgloszeniaPage> {
  await dashboard.page.goto(adres);
  const podglad = new PodgladZgloszeniaPage(dashboard.page);
  await podglad.expectLoaded();
  return podglad;
}

test.describe(
  'TS_18 – Przejęcie zgłoszenia ze wspólnej puli',
  { tag: ['@TS_18', '@BR-ZGL-03', '@KO-5.1', '@KO-5.2', '@KO-5.5'] },
  () => {
    test(
      'TC-124 Zarejestrowane zgłoszenie w kolejce „Do przejęcia”',
      {
        tag: [
          '@TC-124',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.smoke,
          TAGI.kwalifikacja.regresja,
        ],
        annotation: [
          ZALOZENIE_DANYCH,
          {
            type: 'uwaga',
            description:
              'Licznik „Do przejęcia” jest wspólny dla wszystkich – zgłoszenie złożone w tym czasie przez inny test lub osobę zmieni wynik.',
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        await dashboardPage.poWczytaniuKolejek();
        const licznikPrzed = await dashboardPage.licznikKafelka(KafelekZgloszen.DoPrzejecia);
        const { nazwaDluga, loginZglaszajacego } = await zlozZgloszenieUzytkownika(
          dashboardRoli,
          zgloszeniaDoZamkniecia,
          'TC-124',
        );
        await dashboardPage.goto();
        await dashboardPage.poWczytaniuKolejek();

        // Act
        await dashboardPage.wyszukajWKolejce(nazwaDluga);

        // Assert
        const wiersz = dashboardPage.wierszKolejki(nazwaDluga);
        await expect(wiersz).toHaveCount(1);
        await expect(dashboardPage.komorkaKolejki(wiersz, KolumnaKolejki.Status)).toHaveText(
          StatusZgloszenia.Zarejestrowane,
        );
        await expect(dashboardPage.komorkaKolejki(wiersz, KolumnaKolejki.NazwaPelna)).toHaveText(nazwaDluga);
        await expect(dashboardPage.komorkaKolejki(wiersz, KolumnaKolejki.RodzajZgloszenia)).toHaveText(
          RodzajZgloszenia.Zmiana,
        );
        await expect(dashboardPage.komorkaKolejki(wiersz, KolumnaKolejki.TypJednostki)).toHaveText(dane.typJednostkiJt);
        await expect(dashboardPage.komorkaKolejki(wiersz, KolumnaKolejki.Zglaszajacy)).toHaveText(loginZglaszajacego);
        await expect(dashboardPage.komorkaKolejki(wiersz, KolumnaKolejki.DataZgloszenia)).toHaveText(
          dataPl(dataZaDni(0)),
        );
        await expect(dashboardPage.komorkaKolejki(wiersz, KolumnaKolejki.DataObowiazywania)).toHaveText(
          dataPl(dataZaDni(dane.dniDoZmiany)),
        );
        await expect(wiersz.getByRole('link', { name: 'Przejmij', exact: true })).toBeVisible();
        await expect.poll(() => dashboardPage.licznikKafelka(KafelekZgloszen.DoPrzejecia)).toBe(licznikPrzed + 1);
      },
    );

    test(
      'TC-125 Przejęcie zgłoszenia przez administratora',
      {
        tag: [
          '@TC-125',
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
              'Wpis historii przejęcia na dev (20.11.2026): status „W realizacji”, zdarzenie „Zarejestrowane → W realizacji” (nie „Przejęcie zgłoszenia”), osoba = przejmujący.',
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const { adres, nazwaDluga } = await zlozZgloszenieUzytkownika(dashboardRoli, zgloszeniaDoZamkniecia, 'TC-125');
        const loginAdministratora = await dashboardPage.zalogowanyLogin();
        await dashboardPage.goto();
        await dashboardPage.poWczytaniuKolejek();
        await dashboardPage.wyszukajWKolejce(nazwaDluga);
        const wiersz = dashboardPage.wierszKolejki(nazwaDluga);
        await expect(wiersz).toHaveCount(1);

        // Act
        await dashboardPage.przejmijZKolejki(wiersz);

        // Assert
        const podglad = await otworzPodglad(dashboardPage, adres);
        await expect(podglad.status(StatusZgloszenia.WRealizacji)).toBeVisible();
        await expect(podglad.daneZgloszenia).toContainText(podglad.wzorzecObslugujacego(loginAdministratora));
        const wpisPrzejecia = podglad
          .wierszeHistorii(StatusZgloszenia.WRealizacji)
          .filter({ hasText: loginAdministratora })
          .filter({ hasText: dataEwi(dataZaDni(0)) });
        await expect(wpisPrzejecia).toHaveCount(1);
      },
    );

    test(
      'TC-126 Zgłaszający widzi zgłoszenie „W realizacji” bez możliwości edycji',
      {
        tag: ['@TC-126', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: ZALOZENIE_DANYCH,
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const { adres } = await zlozZgloszenieUzytkownika(dashboardRoli, zgloszeniaDoZamkniecia, 'TC-126');
        const loginAdministratora = await dashboardPage.zalogowanyLogin();
        await (await otworzPodglad(dashboardPage, adres)).przejmij();
        const uzytkownik = await dashboardRoli(Rola.Administrator);

        // Act
        const podglad = await otworzPodglad(uzytkownik, adres);

        // Assert
        await expect(podglad.status(StatusZgloszenia.WRealizacji)).toBeVisible();
        await expect(podglad.daneZgloszenia).toContainText(podglad.wzorzecObslugujacego(loginAdministratora));
        await expect(podglad.przyciskPopraw).toHaveCount(0);
        await expect(podglad.przyciskWycofaj).toHaveCount(0);
      },
    );

    test(
      'TC-127 Zgłoszenie przejęte przez innego administratora',
      { tag: ['@TC-127', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e] },
      async ({ dashboardPage }) => {
        test.fixme(true, JEDNO_KONTO_ADMINISTRATORA);

        // Arrange
        // TODO [ZAŁOŻENIE]: przejęcie pierwszym kontem, sprawdzenie drugim (osobna rola/sesja) – po założeniu konta.
        await dashboardPage.poWczytaniuKolejek();

        // Act
        await dashboardPage.wyszukajWKolejce(zbudujDaneZgloszenia('TC-127').nazwaDluga);

        // Assert
        await expect(dashboardPage.wierszeKolejki.getByRole('link', { name: 'Przejmij', exact: true })).toHaveCount(0);
      },
    );

    test(
      'TC-128 Jednoczesne przejęcie przez dwóch administratorów',
      { tag: ['@TC-128', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e] },
      async ({ dashboardPage }) => {
        test.fixme(true, JEDNO_KONTO_ADMINISTRATORA);

        // Arrange
        // TODO [ZAŁOŻENIE]: dwa konteksty różnych administratorów z tą samą kolejką; treść komunikatu – P-27.
        await dashboardPage.poWczytaniuKolejek();

        // Act
        await dashboardPage.wyszukajWKolejce(zbudujDaneZgloszenia('TC-128').nazwaDluga);

        // Assert
        await expect(dashboardPage.wierszeKolejki).toHaveCount(1);
      },
    );

    test(
      'TC-129 Brak dostępu do kolejki zgłoszeń dla zgłaszającego',
      {
        tag: [
          '@TC-129',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.negatywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.regresja,
          '@KO-4.3',
          '@KO-4.6',
        ],
        annotation: {
          type: 'założenie',
          description:
            'Brak konta „Zgłaszający KOC/SJO/Pion” – sprawdzany Użytkownik podstawowy (też bez roli Administrator). Kolejka nie ma osobnego adresu – to sekcja dashboardu (`/EWI/Dashboard`), więc „URL kolejki” = dashboard bez sekcji „Zgłoszenia do obsługi” i kafelków zgłoszeń.',
        },
      },
      async ({ dashboardRoli }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);

        // Act
        await uzytkownik.goto();

        // Assert
        // Dashboard wczytany (przycisk dostępny dla roli) – dopiero wtedy brak kolejki coś znaczy.
        await expect(uzytkownik.przyciskNoweZgloszenie).toBeVisible();
        await expect(uzytkownik.tytulSekcji('Zgłoszenia do obsługi')).toHaveCount(0);
        await expect(uzytkownik.wyszukiwarkaZgloszen).toHaveCount(0);
        await expect(uzytkownik.kafelekZgloszen(KafelekZgloszen.DoPrzejecia)).toHaveCount(0);
      },
    );

    test(
      'TC-130 Filtrowanie kolejki po statusie i rodzaju zgłoszenia',
      {
        tag: ['@TC-130', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: [
          ZALOZENIE_DANYCH,
          {
            type: 'założenie',
            description:
              'Pewność, że filtr ma co zwrócić: Administrator (osobny kontekst) zgłasza w Arrange likwidację wolnej JT. Sprawdzana pierwsza strona wyników (domyślnie 10 wierszy).',
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const { status, rodzaj } = dane.tc130;
        const uzytkownik = await dashboardRoli(Rola.Administrator);
        const rejestr = await uzytkownik.otworzRejestrJednostek();
        const karta = await rejestr.otworzKarteBezOtwartegoZgloszenia(dane.filtryAktywnejJt);
        const formularz = await karta.zglosLikwidacje();
        await formularz.kalendarz.ustaw(dataZaDni(dane.dniDoLikwidacji));
        const podglad = await formularz.wyslij(zbudujDaneZgloszenia('TC-130').uzasadnienie);
        zgloszeniaDoZamkniecia.push(podglad.adres());
        await dashboardPage.goto();
        await dashboardPage.poWczytaniuKolejek();

        // Act
        await dashboardPage.filtrujKolejke({ status, rodzaj });

        // Assert
        const wiersze = dashboardPage.wierszeKolejki;
        await expect(wiersze.first()).toBeVisible();
        await expect(
          wiersze.filter({ hasNot: dashboardPage.page.getByRole('gridcell', { name: status }) }),
        ).toHaveCount(0);
        await expect(
          wiersze.filter({ hasNot: dashboardPage.page.getByRole('gridcell', { name: rodzaj }) }),
        ).toHaveCount(0);
      },
    );

    test(
      'TC-131 Czas obsługi liczony od przejęcia – zgłoszenie nieprzejęte',
      {
        tag: ['@TC-131', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: ZALOZENIE_DANYCH,
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const { nazwaDluga } = await zlozZgloszenieUzytkownika(dashboardRoli, zgloszeniaDoZamkniecia, 'TC-131');
        await dashboardPage.goto();
        await dashboardPage.poWczytaniuKolejek();

        // Act
        await dashboardPage.wyszukajWKolejce(nazwaDluga);

        // Assert
        const wiersz = dashboardPage.wierszKolejki(nazwaDluga);
        await expect(wiersz).toHaveCount(1);
        await expect(dashboardPage.komorkaKolejki(wiersz, KolumnaKolejki.CzasObslugi)).toHaveText(
          dane.czasObslugiNieprzejetego,
        );
      },
    );

    test(
      'TC-131 Czas obsługi liczony od przejęcia – zgłoszenie przejęte',
      {
        tag: ['@TC-131', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: [
          ZALOZENIE_DANYCH,
          {
            type: 'założenie',
            description:
              'Przejęcia sprzed 2 dni nie da się przygotować w teście – sprawdzane zgłoszenie przejęte dziś (czas obsługi 0 dni).',
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const { adres, nazwaDluga } = await zlozZgloszenieUzytkownika(dashboardRoli, zgloszeniaDoZamkniecia, 'TC-131');
        await (await otworzPodglad(dashboardPage, adres)).przejmij();
        await dashboardPage.goto();
        await dashboardPage.poWczytaniuKolejek();

        // Act
        await dashboardPage.wyszukajWKolejce(nazwaDluga);

        // Assert
        const wiersz = dashboardPage.wierszKolejki(nazwaDluga);
        await expect(wiersz).toHaveCount(1);
        await expect(dashboardPage.komorkaKolejki(wiersz, KolumnaKolejki.CzasObslugi)).toHaveText(
          dane.czasObslugiPrzejetegoDzis,
        );
      },
    );
  },
);

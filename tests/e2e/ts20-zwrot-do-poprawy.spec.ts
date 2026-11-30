import { dataIso } from '../../src/components/kalendarz.component';
import { dataZaDni, zbudujDaneZgloszenia } from '../../src/data/builders/zgloszenie.builder';
import * as ts20Dane from '../../src/data/json/ts20-zwrot-do-poprawy.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs20 } from '../../src/data/types/zgloszenia.types';
import { expect, test } from '../../src/fixtures';
import { type DashboardPage, KolumnaKolejki } from '../../src/pages/dashboard.page';
import { PodgladZgloszeniaPage, StatusZgloszenia } from '../../src/pages/podglad-zgloszenia.page';
import { PoleZmiany } from '../../src/pages/zgloszenie.page';

const dane: DaneTs20 = ts20Dane;

// Zwrot prowadzi Administrator; zgłoszenia składa i poprawia też Administrator (P-38) w osobnym kontekście (`dashboardRoli`).
test.use({ rola: Rola.Administrator });

// Testy po kolei: zgłoszenie blokuje jednostkę, a równoległe testy wybrałyby tę samą wolną JT (jak TS_18, TS_19).
test.describe.configure({ mode: 'default', timeout: 240_000 });

const ZALOZENIE_DANYCH = {
  type: 'założenie',
  description:
    'Zgłoszenie zmiany nazwy długiej składa Administrator (P-38, osobny kontekst) dla pierwszej aktywnej JT bez otwartego zgłoszenia (nazwa z datą i godziną). Po teście fixture zwraca przejęte zgłoszenie do poprawy, a zgłaszający je wycofuje.',
};

const ZALOZENIE_OKNA_ZWROTU = {
  type: 'założenie',
  description:
    'Dev 23.11.2026: okno nazywa się „Zwrot do poprawy” (nie „Zwrócić zgłoszenie do poprawy?”), pole „Komentarz” (nie „Wskaż, co trzeba poprawić w zgłoszeniu”), przycisk „Zwróć”. Pole wymagane = etykieta z gwiazdką i komunikat „Wpisz komentarz.”.',
};

const JEDNO_KONTO_ADMINISTRATORA =
  'Na dev jest jedno konto „Administrator” (EWI_ADMINISTRATOR w .env) – przypadek wymaga drugiego administratora.';

/** Zgłoszenie złożone przez Administratora (osobny kontekst) i przejęte w Arrange przez Administratora. */
interface PrzejeteZgloszenie {
  adres: string;
  nazwaDluga: string;
  /** Dashboard zgłaszającego (osobny kontekst). */
  uzytkownik: DashboardPage;
  /** Podgląd zgłoszenia w kontekście Administratora (status „W realizacji”). */
  podglad: PodgladZgloszeniaPage;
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

/**
 * Administrator (jako zgłaszający, osobny kontekst) zgłasza zmianę nazwy długiej wolnej JT, a Administrator przejmuje zgłoszenie
 * (warunek „Zgłoszenie zmiany w statusie »W realizacji«”). Adres trafia do sprzątania.
 * @param administrator - dashboard Administratora (rola pliku spec)
 * @param dashboardRoli - fixture otwierający dashboard innej roli
 * @param doZamkniecia - lista zgłoszeń do zamknięcia po teście
 * @param idPrzypadku - identyfikator przypadku do unikalnych wartości
 * @returns przejęte zgłoszenie z podglądem Administratora
 */
async function przygotujZgloszenieWRealizacji(
  administrator: DashboardPage,
  dashboardRoli: (rola: Rola) => Promise<DashboardPage>,
  doZamkniecia: string[],
  idPrzypadku: string,
): Promise<PrzejeteZgloszenie> {
  const uzytkownik = await dashboardRoli(Rola.Administrator);
  const zgloszenie = zbudujDaneZgloszenia(idPrzypadku);
  const { podglad: zlozone } = await uzytkownik.zglosZmianeNazwyDlugiejWolnejJednostki(
    dane.filtryAktywnejJt,
    zgloszenie.nazwaDluga,
    zgloszenie.uzasadnienie,
    dataZaDni(dane.dniDoZmiany),
  );
  const adres = zlozone.adres();
  doZamkniecia.push(adres);
  const podglad = await otworzPodglad(administrator, adres);
  await podglad.przejmij();
  return { adres, nazwaDluga: zgloszenie.nazwaDluga, uzytkownik, podglad };
}

/**
 * Jak `przygotujZgloszenieWRealizacji`, a następnie Administrator zwraca zgłoszenie do poprawy z komentarzem
 * (warunek „Zgłoszenie zwrócone do poprawy”).
 * @param administrator - dashboard Administratora (rola pliku spec)
 * @param dashboardRoli - fixture otwierający dashboard innej roli
 * @param doZamkniecia - lista zgłoszeń do zamknięcia po teście
 * @param idPrzypadku - identyfikator przypadku do unikalnych wartości
 * @returns zgłoszenie zwrócone do poprawy
 */
async function przygotujZgloszenieZwrocone(
  administrator: DashboardPage,
  dashboardRoli: (rola: Rola) => Promise<DashboardPage>,
  doZamkniecia: string[],
  idPrzypadku: string,
): Promise<PrzejeteZgloszenie> {
  const zgloszenie = await przygotujZgloszenieWRealizacji(administrator, dashboardRoli, doZamkniecia, idPrzypadku);
  await zgloszenie.podglad.zwrocDoPoprawy(dane.komentarzZwrotu);
  return zgloszenie;
}

test.describe(
  'TS_20 – Zwrot zgłoszenia do poprawy i ponowne wysłanie',
  { tag: ['@TS_20', '@BR-ZGL-03', '@KO-5.3'] },
  () => {
    test(
      'TC-139 Zwrot zgłoszenia do poprawy z komentarzem',
      {
        tag: [
          '@TC-139',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.smoke,
          TAGI.kwalifikacja.regresja,
        ],
        annotation: [
          ZALOZENIE_DANYCH,
          ZALOZENIE_OKNA_ZWROTU,
          {
            type: 'założenie',
            description:
              'Dev 23.11.2026: dashboard Administratora nie ma kafelka „Zwrócone” (są: Do przejęcia, W realizacji, Czeka na SAP). Widoczność zwróconego zgłoszenia sprawdzana w „Moje zgłoszenia” zgłaszającego (status w wierszu). Wpis historii: status „Zwrócone do poprawy”, zdarzenie „W realizacji → Zwrócone do poprawy”, komentarz, osoba = login administratora.',
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const { nazwaDluga, uzytkownik, podglad } = await przygotujZgloszenieWRealizacji(
          dashboardPage,
          dashboardRoli,
          zgloszeniaDoZamkniecia,
          'TC-139',
        );
        const loginAdministratora = await dashboardPage.zalogowanyLogin();
        await podglad.otworzZwrotDoPoprawy();

        // Act
        await podglad.sprobujZwrocic(dane.komentarzZwrotu);

        // Assert
        await expect(podglad.oknoZwrotu).toBeHidden();
        await expect(podglad.status(StatusZgloszenia.ZwroconeDoPoprawy)).toBeVisible();
        const wpisZwrotu = podglad
          .wierszeHistorii(dane.zdarzeniaHistorii.zwrot)
          .filter({ hasText: dane.komentarzZwrotu })
          .filter({ hasText: loginAdministratora });
        await expect(wpisZwrotu).toHaveCount(1);

        await uzytkownik.goto();
        await uzytkownik.poWczytaniuKolejek();
        await uzytkownik.sortujMojeZgloszeniaOdNajnowszych();
        const wiersz = uzytkownik.wierszMojegoZgloszenia(nazwaDluga);
        await expect(wiersz).toHaveCount(1);
        await expect(uzytkownik.komorkaKolejki(wiersz, KolumnaKolejki.Status)).toHaveText(
          StatusZgloszenia.ZwroconeDoPoprawy,
        );
      },
    );

    test(
      'TC-140 Zwrot do poprawy bez komentarza',
      {
        tag: ['@TC-140', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [ZALOZENIE_DANYCH, ZALOZENIE_OKNA_ZWROTU],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const { podglad } = await przygotujZgloszenieWRealizacji(
          dashboardPage,
          dashboardRoli,
          zgloszeniaDoZamkniecia,
          'TC-140',
        );
        await podglad.otworzZwrotDoPoprawy();

        // Act
        await podglad.sprobujZwrocic('');

        // Assert
        await expect(podglad.oknoZwrotu.getByText(dane.komunikatBrakuKomentarza, { exact: true })).toBeVisible();
        await expect(podglad.oknoZwrotu).toBeVisible();
        await expect(podglad.status(StatusZgloszenia.WRealizacji)).toBeVisible();
        await expect(podglad.wierszeHistorii(dane.zdarzeniaHistorii.zwrot)).toHaveCount(0);
      },
    );

    test(
      'TC-141 Anulowanie okna zwrotu do poprawy',
      {
        tag: ['@TC-141', TAGI.priorytet.niski, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e],
        annotation: [ZALOZENIE_DANYCH, ZALOZENIE_OKNA_ZWROTU],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const { podglad } = await przygotujZgloszenieWRealizacji(
          dashboardPage,
          dashboardRoli,
          zgloszeniaDoZamkniecia,
          'TC-141',
        );
        await podglad.otworzZwrotDoPoprawy();
        await podglad.komentarzZwrotu.fill(dane.komentarzZwrotu);

        // Act
        await podglad.anulujZwrot();

        // Assert
        // Ponowne otwarcie – stan z serwera, nie tylko zamknięte okno.
        const poAnulowaniu = await podglad.otworzPonownie();
        await expect(poAnulowaniu.status(StatusZgloszenia.WRealizacji)).toBeVisible();
        await expect(poAnulowaniu.przyciskZwrocDoPoprawy).toBeVisible();
        await expect(poAnulowaniu.wierszeHistorii(dane.zdarzeniaHistorii.zwrot)).toHaveCount(0);
        await expect(poAnulowaniu.daneZgloszenia).not.toContainText(dane.komentarzZwrotu);
      },
    );

    test(
      'TC-142 Zgłaszający widzi komentarz administratora',
      {
        tag: ['@TC-142', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          ZALOZENIE_DANYCH,
          {
            type: 'założenie',
            description:
              'Dev 23.11.2026: nad „Danymi zgłoszenia” blok „Komentarz administratora (<login>, <RRRR-MM-DD>)” z treścią. „Moje zgłoszenia” nie ma wyszukiwarki i jest stronicowane od najstarszych – wiersz szukany po sortowaniu „Data zgł.” malejąco.',
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const { nazwaDluga, uzytkownik } = await przygotujZgloszenieZwrocone(
          dashboardPage,
          dashboardRoli,
          zgloszeniaDoZamkniecia,
          'TC-142',
        );
        const loginAdministratora = await dashboardPage.zalogowanyLogin();
        await uzytkownik.goto();

        // Act
        const podglad = await uzytkownik.otworzMojeZgloszenie(nazwaDluga);

        // Assert
        await expect(podglad.status(StatusZgloszenia.ZwroconeDoPoprawy)).toBeVisible();
        await expect(podglad.naglowekKomentarzaAdministratora).toBeVisible();
        await expect(podglad.daneZgloszenia).toContainText(
          podglad.wzorzecKomentarzaAdministratora(loginAdministratora, dataIso(dataZaDni(0)), dane.komentarzZwrotu),
        );
        await expect(podglad.przyciskiAkcji).toHaveCount(dane.akcjeZglaszajacego.length);
        for (const akcja of dane.akcjeZglaszajacego) {
          await expect(podglad.przyciskiAkcji.filter({ hasText: akcja })).toHaveCount(1);
        }
      },
    );

    test(
      'TC-143 Poprawa i ponowne wysłanie zgłoszenia',
      {
        tag: ['@TC-143', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          ZALOZENIE_DANYCH,
          {
            type: 'założenie',
            description:
              'Dev 23.11.2026: po „Wyślij ponownie” historia ma jeden wpis „Zwrócone do poprawy → Zarejestrowane” (przypadek wymienia osobno „poprawienie” i „ponowne wysłanie”). „Obsługuje” = „—”. Poprawka = nowa, krótsza nazwa długa z buildera.',
          },
          {
            type: 'do analizy',
            description:
              'Dev 23.11.2026: formularz poprawy nie zaznacza wcześniej zgłoszonych zmian (pola „Wybierz co zmieniasz” puste) – wysłanie bez ponownego wskazania zmiany może zgubić zmianę z pierwotnego zgłoszenia. Test zaznacza nazwę długą ponownie.',
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const { adres, uzytkownik } = await przygotujZgloszenieZwrocone(
          dashboardPage,
          dashboardRoli,
          zgloszeniaDoZamkniecia,
          'TC-143',
        );
        const { nazwaDluga: poprawionaNazwa } = zbudujDaneZgloszenia('TC-143 POPR');
        const formularz = await (await otworzPodglad(uzytkownik, adres)).popraw();
        await formularz.zmien(PoleZmiany.NazwaDluga, poprawionaNazwa);

        // Act
        const podglad = await formularz.wyslijPonownie();

        // Assert
        await expect(podglad.komunikat).toContainText(dane.komunikatWyslaniaPonownie);
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await expect(podglad.daneZgloszenia).toContainText(podglad.wzorzecObslugujacego(dane.brakWartosci));
        const { zlozenie, przejecie, zwrot, ponowneWyslanie } = dane.zdarzeniaHistorii;
        await expect(podglad.wpisyHistorii).toHaveCount(4);
        await expect(podglad.wpisyHistorii).toContainText([zlozenie, przejecie, zwrot, ponowneWyslanie]);
        await expect(podglad.wierszeHistorii(zwrot).filter({ hasText: dane.komentarzZwrotu })).toHaveCount(1);

        await dashboardPage.goto();
        await dashboardPage.poWczytaniuKolejek();
        await dashboardPage.wyszukajWKolejce(poprawionaNazwa);
        const wiersz = dashboardPage.wierszKolejki(poprawionaNazwa);
        await expect(wiersz).toHaveCount(1);
        await expect(dashboardPage.komorkaKolejki(wiersz, KolumnaKolejki.Status)).toHaveText(
          StatusZgloszenia.Zarejestrowane,
        );
        await expect(wiersz.getByRole('link', { name: 'Przejmij', exact: true })).toBeVisible();
      },
    );

    test(
      'TC-144 Poprawione zgłoszenie przejmuje inny administrator',
      { tag: ['@TC-144', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e] },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        test.fixme(true, JEDNO_KONTO_ADMINISTRATORA);

        // Arrange
        // TODO [ZAŁOŻENIE]: zwrot pierwszym kontem administratora, przejęcie drugim (osobna rola/sesja) – po założeniu konta.
        const { adres, uzytkownik } = await przygotujZgloszenieZwrocone(
          dashboardPage,
          dashboardRoli,
          zgloszeniaDoZamkniecia,
          'TC-144',
        );
        const formularz = await (await otworzPodglad(uzytkownik, adres)).popraw();
        await formularz.zmien(PoleZmiany.NazwaDluga, zbudujDaneZgloszenia('TC-144 POPR').nazwaDluga);
        await formularz.wyslijPonownie();
        const drugiAdministrator = dashboardPage;
        const loginDrugiego = await drugiAdministrator.zalogowanyLogin();
        const podglad = await otworzPodglad(drugiAdministrator, adres);

        // Act
        await podglad.przejmij();

        // Assert
        await expect(podglad.status(StatusZgloszenia.WRealizacji)).toBeVisible();
        await expect(podglad.daneZgloszenia).toContainText(podglad.wzorzecObslugujacego(loginDrugiego));
        await expect(
          podglad.wierszeHistorii(dane.zdarzeniaHistorii.zwrot).filter({ hasText: dane.komentarzZwrotu }),
        ).toHaveCount(1);
      },
    );

    test(
      'TC-145 Walidacje działają przy poprawie zgłoszenia',
      {
        tag: ['@TC-145', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, '@BR-PAR-04'],
        annotation: ZALOZENIE_DANYCH,
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const { adres, uzytkownik } = await przygotujZgloszenieZwrocone(
          dashboardPage,
          dashboardRoli,
          zgloszeniaDoZamkniecia,
          'TC-145',
        );
        const podglad = await otworzPodglad(uzytkownik, adres);
        const formularz = await podglad.popraw();
        await formularz.uzasadnienie.clear();

        // Act
        await formularz.sprobujWyslac();

        // Assert
        await expect(formularz.komunikatWalidacji(dane.komunikatBrakuUzasadnienia)).toBeVisible();
        await expect(formularz.przyciskWyslij).toBeVisible();
        // Ponowne otwarcie – zgłoszenie nie zostało wysłane (status i historia bez zmian).
        const poProbie = await podglad.otworzPonownie();
        await expect(poProbie.status(StatusZgloszenia.ZwroconeDoPoprawy)).toBeVisible();
        await expect(poProbie.wierszeHistorii(dane.zdarzeniaHistorii.ponowneWyslanie)).toHaveCount(0);
      },
    );
  },
);

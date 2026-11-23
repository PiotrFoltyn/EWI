import { readFile } from 'node:fs/promises';
import * as path from 'node:path';
import { dataIso } from '../../src/components/kalendarz.component';
import { dataZaDni, zbudujDaneZgloszenia } from '../../src/data/builders/zgloszenie.builder';
import * as ts19Dane from '../../src/data/json/ts19-weryfikacja-zgloszenia.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs19 } from '../../src/data/types/zgloszenia.types';
import { expect, test } from '../../src/fixtures';
import type { DashboardPage } from '../../src/pages/dashboard.page';
import { EtykietaPola, type KartaJednostkiPage } from '../../src/pages/karta-jednostki.page';
import {
  EtapWeryfikacji,
  KolumnaZmiany,
  PodgladZgloszeniaPage,
  StatusZgloszenia,
} from '../../src/pages/podglad-zgloszenia.page';
import { PoleZmiany } from '../../src/pages/zgloszenie.page';

const dane: DaneTs19 = ts19Dane;

// Weryfikację prowadzi Administrator; zgłoszenia składa Użytkownik podstawowy w osobnym kontekście (`dashboardRoli`).
test.use({ rola: Rola.Administrator });

// Testy po kolei: zgłoszenie blokuje jednostkę, a równoległe testy wybrałyby tę samą wolną JT (jak TS_18).
test.describe.configure({ mode: 'default', timeout: 240_000 });

const KATALOG_PLIKOW = path.join(__dirname, '../../src/data/pliki');

const ZALOZENIE_DANYCH = {
  type: 'założenie',
  description:
    'Zgłoszenie składa Użytkownik podstawowy dla pierwszej aktywnej JT bez otwartego zgłoszenia (wartości z datą i godziną). Po teście fixture zwraca przejęte zgłoszenie do poprawy, a zgłaszający je wycofuje.',
};

const BRAK_ROLI_PIONU =
  'Brak konta „Zgłaszający Pion” na dev – Administrator i Użytkownik podstawowy zgłaszają tylko JT.';

const BRAK_ROLI_AKCEPTUJACEGO =
  'Brak konta „Akceptujący koszty” na dev – nie da się zaakceptować kosztów w Arrange (jak TS_15 / TC-102 – TC-105).';

/** Dane jednostki odczytane z karty przed zgłoszeniem – wartości „Było” na ekranie weryfikacji. */
interface ObecneDaneJednostki {
  mpk: string;
  mpkStatystyczna: string;
  nazwaDluga: string;
  adresSiedziby: string;
}

/** Zgłoszenie złożone w Arrange przez Użytkownika podstawowego. */
interface ZlozoneZgloszenie {
  adres: string;
  jednostka: ObecneDaneJednostki;
  nazwaDluga: string;
  nrBudynku: string;
  uzasadnienie: string;
}

/**
 * Odczytuje z karty dane jednostki prezentowane później jako „Było” i rekordy zgłoszenia.
 * @param karta - karta wybranej jednostki
 * @returns obecne dane jednostki
 */
async function odczytajJednostke(karta: KartaJednostkiPage): Promise<ObecneDaneJednostki> {
  const odczytaj = async (etykieta: EtykietaPola): Promise<string> => (await karta.pole(etykieta).innerText()).trim();
  return {
    mpk: await odczytaj(EtykietaPola.MpkGlowny),
    mpkStatystyczna: await odczytaj(EtykietaPola.Statystyczna),
    nazwaDluga: await odczytaj(EtykietaPola.NazwaDluga),
    adresSiedziby: await odczytaj(EtykietaPola.AdresSiedziby),
  };
}

/**
 * Użytkownik podstawowy (osobny kontekst) zgłasza zmianę nazwy długiej i adresu (ulica, nr budynku) wolnej JT.
 * @param dashboardRoli - fixture otwierający dashboard innej roli
 * @param doZamkniecia - lista zgłoszeń do zamknięcia po teście
 * @param idPrzypadku - identyfikator przypadku do unikalnych wartości
 * @returns adres zgłoszenia, obecne dane jednostki i zgłoszone wartości
 */
async function zlozZmianeNazwyIAdresu(
  dashboardRoli: (rola: Rola) => Promise<DashboardPage>,
  doZamkniecia: string[],
  idPrzypadku: string,
): Promise<ZlozoneZgloszenie> {
  const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
  const zgloszenie = zbudujDaneZgloszenia(idPrzypadku);
  const rejestr = await uzytkownik.otworzRejestrJednostek();
  const karta = await rejestr.otworzKarteBezOtwartegoZgloszenia(dane.filtryAktywnejJt);
  const jednostka = await odczytajJednostke(karta);
  const formularz = await karta.zglosZmiane();
  await formularz.zmien(PoleZmiany.NazwaDluga, zgloszenie.nazwaDluga);
  await formularz.zmien(PoleZmiany.Ulica, dane.nowaUlica);
  await formularz.zmien(PoleZmiany.NrBudynku, zgloszenie.nrBudynku);
  await formularz.kalendarz.ustaw(dataZaDni(dane.dniDoZmiany));
  const podglad = await formularz.wyslij(zgloszenie.uzasadnienie);
  doZamkniecia.push(podglad.adres());
  return { adres: podglad.adres(), jednostka, ...zgloszenie };
}

/**
 * Użytkownik podstawowy (osobny kontekst) zgłasza likwidację wolnej JT z załącznikiem PDF.
 * @param dashboardRoli - fixture otwierający dashboard innej roli
 * @param doZamkniecia - lista zgłoszeń do zamknięcia po teście
 * @param idPrzypadku - identyfikator przypadku do unikalnych wartości
 * @returns adres zgłoszenia, obecne dane jednostki i uzasadnienie
 */
async function zlozLikwidacjeZZalacznikiem(
  dashboardRoli: (rola: Rola) => Promise<DashboardPage>,
  doZamkniecia: string[],
  idPrzypadku: string,
): Promise<ZlozoneZgloszenie> {
  const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
  const zgloszenie = zbudujDaneZgloszenia(idPrzypadku);
  const rejestr = await uzytkownik.otworzRejestrJednostek();
  const karta = await rejestr.otworzKarteBezOtwartegoZgloszenia(dane.filtryAktywnejJt);
  const jednostka = await odczytajJednostke(karta);
  const formularz = await karta.zglosLikwidacje();
  await formularz.kalendarz.ustaw(dataZaDni(dane.dniDoLikwidacji));
  await formularz.dodajZalacznik(path.join(KATALOG_PLIKOW, dane.plikZalacznika));
  await expect(formularz.zalacznik(dane.plikZalacznika)).toBeVisible();
  const podglad = await formularz.wyslij(zgloszenie.uzasadnienie);
  doZamkniecia.push(podglad.adres());
  return { adres: podglad.adres(), jednostka, ...zgloszenie };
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
 * Administrator przejmuje zgłoszenie z jego podglądu (warunek „przejął zgłoszenie”).
 * @param dashboard - dashboard Administratora
 * @param adres - adres podglądu zgłoszenia
 */
async function przejmij(dashboard: DashboardPage, adres: string): Promise<void> {
  await (await otworzPodglad(dashboard, adres)).przejmij();
}

test.describe(
  'TS_19 – Weryfikacja zgłoszenia zmiany i likwidacji',
  { tag: ['@TS_19', '@BR-ZGL-03', '@KO-5.1', '@KO-14', '@KO-15'] },
  () => {
    test(
      'TC-132 Weryfikacja zmiany – zakres zmienianych pól',
      {
        tag: [
          '@TC-132',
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
              'Dev 23.11.2026: „Zmiany do wprowadzenia” ma kolumny Pole / Było / Będzie / Pole w SAP / Od kiedy – bez kolumny „Dotyczy rekordów”. Jednostkę główną i statystyczną wskazuje znacznik „(+JS)” w „Pole w SAP” (np. „Nazwa (+JS)”).',
          },
          {
            type: 'założenie',
            description:
              'Adres: zmieniane ulica i nr budynku (nr z buildera). Kodu pocztowego nie zmieniamy – TS_13 / TC-72: wiersz kodu gubi miejscowość (do analizy). „Było” = część adresu z karty przed przecinkiem.',
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const { adres, jednostka, nazwaDluga, nrBudynku, uzasadnienie } = await zlozZmianeNazwyIAdresu(
          dashboardRoli,
          zgloszeniaDoZamkniecia,
          'TC-132',
        );
        await przejmij(dashboardPage, adres);

        // Act
        const podglad = await otworzPodglad(dashboardPage, adres);

        // Assert
        await expect(podglad.etap(EtapWeryfikacji.Zmiany)).toBeVisible();
        await expect(podglad.status(StatusZgloszenia.WRealizacji)).toBeVisible();

        const wierszNazwy = podglad.wierszZmianyPola(dane.poleWPodgladzie.nazwaDluga);
        await expect(wierszNazwy).toHaveCount(1);
        await expect(podglad.komorkaZmiany(wierszNazwy, KolumnaZmiany.Bylo)).toHaveText(jednostka.nazwaDluga);
        await expect(podglad.komorkaZmiany(wierszNazwy, KolumnaZmiany.Bedzie)).toHaveText(nazwaDluga);

        const obecnaUlica = jednostka.adresSiedziby.split(',')[0]?.trim() || dane.brakWartosci;
        const wierszAdresu = podglad.wierszZmianyPola(dane.poleWPodgladzie.adresUlicaINumer);
        await expect(wierszAdresu).toHaveCount(1);
        await expect(podglad.komorkaZmiany(wierszAdresu, KolumnaZmiany.Bylo)).toHaveText(obecnaUlica);
        await expect(podglad.komorkaZmiany(wierszAdresu, KolumnaZmiany.Bedzie)).toContainText(
          `${dane.nowaUlica} ${nrBudynku}`,
        );

        const dataZmiany = dataIso(dataZaDni(dane.dniDoZmiany));
        for (const wiersz of [wierszNazwy, wierszAdresu]) {
          await expect(podglad.komorkaZmiany(wiersz, KolumnaZmiany.OdKiedy)).toHaveText(dataZmiany);
          await expect(podglad.komorkaZmiany(wiersz, KolumnaZmiany.PoleWSap)).toContainText(
            dane.znacznikJednostkiStatystycznej,
          );
        }
        await expect(podglad.daneZgloszenia).toContainText(
          podglad.wzorzecPola(dane.etykiety.zmianaObowiazujeOd, dataZmiany),
        );
        await expect(podglad.daneZgloszenia).toContainText(
          podglad.wzorzecPola(dane.etykiety.uzasadnienie, uzasadnienie),
        );
      },
    );

    test(
      'TC-133 Weryfikacja likwidacji – rekordy do zamknięcia',
      {
        tag: ['@TC-133', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          ZALOZENIE_DANYCH,
          {
            type: 'do analizy',
            description:
              'Dev 23.11.2026 (zgłoszenia „Zarejestrowane” i „Wycofane”): „Data likwidacji” bez oznaczenia „wiążąca”. Asercja miękka (`expect.soft`) – reszta przypadku sprawdzana; czerwony wynik do wyjaśnienia z [FIG] „Weryfikacja likwidacji”.',
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const { jo2, oznaczenieDatyWiazacej } = dane.tc133;
        const { adres, jednostka, uzasadnienie } = await zlozLikwidacjeZZalacznikiem(
          dashboardRoli,
          zgloszeniaDoZamkniecia,
          'TC-133',
        );
        await przejmij(dashboardPage, adres);

        // Act
        const podglad = await otworzPodglad(dashboardPage, adres);

        // Assert
        await expect(podglad.etap(EtapWeryfikacji.Likwidacji)).toBeVisible();
        await expect(podglad.jo2RekordowDoZamkniecia).toHaveText(jo2);
        await expect(podglad.sekcjaRekordowDoZamkniecia).toContainText(jednostka.mpk);
        await expect(podglad.sekcjaRekordowDoZamkniecia).toContainText(jednostka.mpkStatystyczna);
        const dataLikwidacji = dataIso(dataZaDni(dane.dniDoLikwidacji));
        await expect(podglad.daneZgloszenia).toContainText(
          podglad.wzorzecPola(dane.etykiety.dataLikwidacji, dataLikwidacji),
        );
        await expect.soft(podglad.daneZgloszenia).toContainText(new RegExp(oznaczenieDatyWiazacej, 'i'));
        await expect(podglad.daneZgloszenia).toContainText(
          podglad.wzorzecPola(dane.etykiety.uzasadnienie, uzasadnienie),
        );
        await expect(podglad.daneZgloszenia.getByText(dane.plikZalacznika, { exact: true })).toBeVisible();
        await expect(podglad.linkPobierzZalacznik).toBeVisible();
      },
    );

    test(
      'TC-134 Weryfikacja likwidacji Pionu – tylko jednostka główna',
      {
        tag: ['@TC-134', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@KO-15.5'],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        test.fixme(true, BRAK_ROLI_PIONU);

        // Arrange
        // TODO [ZAŁOŻENIE]: zgłoszenie likwidacji Pionu kontem „Zgłaszający Pion” (dashboardRoli) – po założeniu konta.
        const { filtryAktywnegoPionu, jo2 } = dane.tc134;
        const rejestr = await dashboardPage.otworzRejestrJednostek();
        const karta = await rejestr.otworzKarteBezOtwartegoZgloszenia(filtryAktywnegoPionu);
        const formularz = await karta.zglosLikwidacje();
        await formularz.kalendarz.ustaw(dataZaDni(dane.dniDoLikwidacji));
        const zgloszony = await formularz.wyslij(zbudujDaneZgloszenia('TC-134').uzasadnienie);
        zgloszeniaDoWycofania.push(zgloszony.adres());
        await przejmij(dashboardPage, zgloszony.adres());

        // Act
        const podglad = await otworzPodglad(dashboardPage, zgloszony.adres());

        // Assert
        await expect(podglad.etap(EtapWeryfikacji.Likwidacji)).toBeVisible();
        await expect(podglad.jo2RekordowDoZamkniecia).toHaveText(jo2);
      },
    );

    test(
      'TC-135 Informacja o akceptacji kosztów na ekranie weryfikacji',
      {
        tag: ['@TC-135', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: {
          type: 'założenie',
          description:
            'Dev 23.11.2026 (zgłoszenie po akceptacji kosztów): sekcja „Koszty i akceptacja” pokazuje „Akceptacja kosztów: Zaakceptowano”, a akceptującego i datę – „Historia zgłoszenia” (zdarzenie „Akceptacja kosztów → Zarejestrowane”). Komunikat „Koszty zaakceptowane” z [FIG] – do potwierdzenia.',
        },
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        test.fixme(true, BRAK_ROLI_AKCEPTUJACEGO);

        // Arrange
        // TODO [ZAŁOŻENIE]: zmiana przeznaczenia MPK (ewidencja kosztów „Tak”) i akceptacja kontem „Akceptujący koszty”.
        const { komunikat, statusAkceptacji } = dane.tc135;
        const { adres } = await zlozZmianeNazwyIAdresu(dashboardRoli, zgloszeniaDoZamkniecia, 'TC-135');
        await przejmij(dashboardPage, adres);

        // Act
        const podglad = await otworzPodglad(dashboardPage, adres);

        // Assert
        await expect(podglad.daneZgloszenia).toContainText(
          podglad.wzorzecPola(dane.etykiety.akceptacjaKosztow, statusAkceptacji),
        );
        await expect(podglad.daneZgloszenia.getByText(komunikat)).toBeVisible();
        await expect(podglad.wierszeHistorii(StatusZgloszenia.AkceptacjaKosztow)).not.toHaveCount(0);
      },
    );

    test(
      'TC-136 Dane zgłoszenia na weryfikacji są tylko do odczytu',
      {
        tag: ['@TC-136', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: ZALOZENIE_DANYCH,
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const { adres, nazwaDluga } = await zlozZmianeNazwyIAdresu(dashboardRoli, zgloszeniaDoZamkniecia, 'TC-136');
        await przejmij(dashboardPage, adres);
        const podglad = await otworzPodglad(dashboardPage, adres);
        await expect(podglad.etap(EtapWeryfikacji.Zmiany)).toBeVisible();

        // Act
        await podglad.sprobujEdytowac(nazwaDluga, dane.tekstEdycji);

        // Assert
        await expect(podglad.daneZgloszenia.getByText(nazwaDluga, { exact: true }).first()).toBeVisible();
        await expect(podglad.daneZgloszenia).not.toContainText(dane.tekstEdycji);
        await expect(podglad.kontrolkiEdycji).toHaveCount(0);
        await expect(podglad.przyciskiAkcji).toHaveCount(dane.akcjeDecyzji.length);
        for (const akcja of dane.akcjeDecyzji) {
          await expect(podglad.przyciskiAkcji.filter({ hasText: akcja })).toHaveCount(1);
        }
      },
    );

    test(
      'TC-137 Pobranie załącznika zgłoszenia',
      {
        tag: ['@TC-137', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: [
          ZALOZENIE_DANYCH,
          {
            type: 'założenie',
            description:
              'Załącznik PDF dodaje zgłaszający do zgłoszenia likwidacji (K-14 – załącznik opcjonalny). Plik porównywany bajt po bajcie.',
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const { adres } = await zlozLikwidacjeZZalacznikiem(dashboardRoli, zgloszeniaDoZamkniecia, 'TC-137');
        await przejmij(dashboardPage, adres);
        const podglad = await otworzPodglad(dashboardPage, adres);

        // Act
        const pobrany = await podglad.pobierzZalacznik();

        // Assert
        expect(pobrany.suggestedFilename()).toBe(dane.plikZalacznika);
        const zawartoscPobrana = await readFile(await pobrany.path());
        const zawartoscOryginalu = await readFile(path.join(KATALOG_PLIKOW, dane.plikZalacznika));
        expect(zawartoscPobrana.equals(zawartoscOryginalu)).toBe(true);
      },
    );

    test(
      'TC-138 Weryfikacja bez przejęcia zgłoszenia',
      {
        tag: ['@TC-138', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e],
        annotation: [
          ZALOZENIE_DANYCH,
          { type: 'założenie', description: 'P-28 (potwierdzone 18.11): decyzje dostępne dopiero po „Przejmij”.' },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const { adres } = await zlozZmianeNazwyIAdresu(dashboardRoli, zgloszeniaDoZamkniecia, 'TC-138');

        // Act
        const podglad = await otworzPodglad(dashboardPage, adres);

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        // „Przejmij” dostępne – podgląd wczytał akcje, więc brak decyzji coś znaczy.
        await expect(podglad.przyciskPrzejmij).toBeVisible();
        await expect(podglad.akcjeDecyzji).toHaveCount(0);
      },
    );
  },
);

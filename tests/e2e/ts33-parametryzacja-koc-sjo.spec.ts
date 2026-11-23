import { znajdzKonto } from '../../src/config/konta';
import { BRAK_KONTA_KOC, DEFEKT_ZAPISU_PARAMETRYZACJI } from '../../src/data/blokady';
import { type NumeryTestowe, zbudujNumeryTestowe } from '../../src/data/builders/zgloszenie.builder';
import * as ts33Dane from '../../src/data/json/ts33-parametryzacja-koc-sjo.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs33 } from '../../src/data/types/parametryzacja.types';
import { expect, test } from '../../src/fixtures';
import {
  przejmijIOtworzParametryzacje,
  sparametryzujIZakoncz,
  zlozUtworzenieTypu,
  zlozUtworzenieZJednostkamiWewnetrznymi,
} from '../../src/flows/obieg-zgloszenia.flow';
import { type DashboardPage, KafelekZgloszen, KolumnaKolejki } from '../../src/pages/dashboard.page';
import { EtykietaPola, KolumnaHistorii, KolumnaKomorkiMpk } from '../../src/pages/karta-jednostki.page';
import { type ParametryzacjaPage, PoleParametryzacji, RekordParametryzacji } from '../../src/pages/parametryzacja.page';
import { PodgladZgloszeniaPage, StatusZgloszenia } from '../../src/pages/podglad-zgloszenia.page';

const dane: DaneTs33 = ts33Dane;

// Rola pliku: Administrator (parametryzacja); zgłoszenia KOC / SJO składa „Zgłaszający KOC/SJO/Pion” (`dashboardRoli`).
test.use({ rola: Rola.Administrator });

test.describe.configure({ mode: 'default', timeout: 300_000 });

const ROK = new Date().getFullYear();

const ZALOZENIE_PARAMETRYZACJI = {
  type: 'założenie',
  description:
    'Ekran parametryzacji sprawdzony na dev dla JT (23.11.2026): `/EWI/Parameterization`, JO1 = litera + 3 znaki, sekcja „Jednostka statystyczna”, „Zapisz parametryzacje”. Zapis i „Zakończ” (z oknem potwierdzenia) niezweryfikowane. Numery „z SAP” testowe (JO1 i O-ZSI z prefiksem „T”, builder) – zakończenie tworzy jednostki na dev.',
};

/** Zgłoszenie utworzenia na ekranie parametryzacji (Administrator). */
interface UtworzenieWParametryzacji {
  adres: string;
  nazwaPelna: string;
  parametryzacja: ParametryzacjaPage;
}

/**
 * Zgłaszający KOC/SJO/Pion składa utworzenie (KOC / SJO bez jednostek wewnętrznych), Administrator przejmuje,
 * akceptuje i otwiera parametryzację.
 * @param administrator - dashboard Administratora
 * @param dashboardRoli - fixture otwierający dashboard innej roli
 * @param doSprzatania - lista zgłoszeń do sprzątania
 * @param idPrzypadku - identyfikator przypadku
 * @param typ - typ kafelka (KOC, SJO)
 * @returns adres, nazwa pełna i ekran parametryzacji
 */
async function utworzenieWParametryzacji(
  administrator: DashboardPage,
  dashboardRoli: (rola: Rola) => Promise<DashboardPage>,
  doSprzatania: string[],
  idPrzypadku: string,
  typ: string,
): Promise<UtworzenieWParametryzacji> {
  const zglaszajacy = await dashboardRoli(Rola.ZglaszajacyKocSjoPion);
  const { adres, nazwaPelna } = await zlozUtworzenieTypu(
    zglaszajacy,
    typ,
    dane.nowaJednostka,
    doSprzatania,
    idPrzypadku,
    true,
  );
  return { adres, nazwaPelna, parametryzacja: await przejmijIOtworzParametryzacje(administrator, adres) };
}

/**
 * Pełne utworzenie KOC z literą Y: zgłoszenie, akceptacja, parametryzacja testowymi numerami i „Zakończ”.
 * @param administrator - dashboard Administratora
 * @param dashboardRoli - fixture otwierający dashboard innej roli
 * @param doSprzatania - lista zgłoszeń do sprzątania
 * @param idPrzypadku - identyfikator przypadku
 * @returns MPK główny i statystyczny, nazwa, numery i podgląd zakończonego zgłoszenia
 */
async function zakonczoneUtworzenieKoc(
  administrator: DashboardPage,
  dashboardRoli: (rola: Rola) => Promise<DashboardPage>,
  doSprzatania: string[],
  idPrzypadku: string,
): Promise<{
  mpkGlowny: string;
  mpkStatystyczny: string;
  nazwaPelna: string;
  numery: NumeryTestowe;
  podglad: PodgladZgloszeniaPage;
}> {
  const { nazwaPelna, parametryzacja } = await utworzenieWParametryzacji(
    administrator,
    dashboardRoli,
    doSprzatania,
    idPrzypadku,
    dane.typKoc,
  );
  const numery = zbudujNumeryTestowe();
  const podglad = await sparametryzujIZakoncz(parametryzacja, numery);
  return {
    mpkGlowny: `${dane.literaY}${numery.jo1}${dane.jo2Glowny}${dane.jo3}`,
    mpkStatystyczny: `${dane.literaY}${numery.jo1}${dane.jo2Statystyczny}${dane.jo3}`,
    nazwaPelna,
    numery,
    podglad,
  };
}

test.describe(
  'TS_33 – Parametryzacja i zakończenie utworzenia KOC i SJO',
  {
    tag: ['@TS_33', '@BR-PAR-01', '@BR-NUM-08', '@BR-NUM-10', '@BR-ZGL-03', '@KO-6', '@KO-9', '@KO-10', '@KO-16.1'],
    annotation: ZALOZENIE_PARAMETRYZACJI,
  },
  () => {
    test.fixme(!znajdzKonto(Rola.ZglaszajacyKocSjoPion), BRAK_KONTA_KOC);

    test(
      'TC-233 Podpowiedź stałych elementów MPK dla KOC z literą Y',
      { tag: ['@TC-233', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        // Arrange
        const zglaszajacy = await dashboardRoli(Rola.ZglaszajacyKocSjoPion);
        const { adres } = await zlozUtworzenieTypu(
          zglaszajacy,
          dane.typKoc,
          dane.nowaJednostka,
          zgloszeniaDoWycofania,
          'TC-233',
          true,
        );

        // Act
        const parametryzacja = await przejmijIOtworzParametryzacje(dashboardPage, adres);

        // Assert
        await expect(parametryzacja.literaJo1()).toHaveText(dane.literaY);
        await expect(parametryzacja.pole(PoleParametryzacji.Jo2)).toHaveValue(dane.jo2Glowny);
        await expect(parametryzacja.pole(PoleParametryzacji.Jo3)).toHaveValue(dane.jo3);
        await expect(parametryzacja.pole(PoleParametryzacji.Jo2)).toBeDisabled();
        await expect(parametryzacja.pole(PoleParametryzacji.Jo3)).toBeDisabled();
        await expect(parametryzacja.pole(PoleParametryzacji.Jo1)).toBeEditable();
        await expect(parametryzacja.pole(PoleParametryzacji.Jo1)).toHaveAttribute('maxlength', '3');
      },
    );

    test(
      'TC-234 Zakończenie utworzenia KOC tworzy MPK główny i statystyczny',
      {
        tag: [
          '@TC-234',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.smoke,
          TAGI.kwalifikacja.regresja,
        ],
        annotation: {
          type: 'założenie',
          description:
            'MPK z przypadku (Y0A50000) zastąpiony testowym JO1 z buildera – stały MPK powtórzyłby się na dev.',
        },
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);

        // Arrange
        const { nazwaPelna, parametryzacja } = await utworzenieWParametryzacji(
          dashboardPage,
          dashboardRoli,
          zgloszeniaDoWycofania,
          'TC-234',
          dane.typKoc,
        );
        const numery = zbudujNumeryTestowe();
        const mpkGlowny = `${dane.literaY}${numery.jo1}${dane.jo2Glowny}${dane.jo3}`;
        const mpkStatystyczny = `${dane.literaY}${numery.jo1}${dane.jo2Statystyczny}${dane.jo3}`;

        // Act
        const podglad = await sparametryzujIZakoncz(parametryzacja, numery);

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zakonczone)).toBeVisible();
        const rejestr = await dashboardPage.otworzRejestrJednostek();
        for (const mpk of [mpkGlowny, mpkStatystyczny]) {
          const karta = await rejestr.otworzKarteJednostki(mpk);
          await expect(karta.znacznikiNaglowka.filter({ hasText: dane.statusAktywna }), mpk).toHaveCount(1);
          await karta.wrocDoWynikow();
        }
        await expect(rejestr.tabela.wiersze.filter({ hasText: nazwaPelna }).first()).toBeVisible();
      },
    );

    test(
      'TC-235 Parametry jednostki statystycznej KOC',
      { tag: ['@TC-235', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);

        // Arrange
        const { mpkGlowny, mpkStatystyczny, nazwaPelna } = await zakonczoneUtworzenieKoc(
          dashboardPage,
          dashboardRoli,
          zgloszeniaDoWycofania,
          'TC-235',
        );
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const rejestr = await uzytkownik.otworzRejestrJednostek();
        const kartaGlowna = await rejestr.otworzKarteJednostki(mpkGlowny);
        const adresGlownej = (await kartaGlowna.pole(EtykietaPola.AdresSiedziby).innerText()).trim();
        await kartaGlowna.wrocDoWynikow();

        // Act
        const karta = await rejestr.otworzKarteJednostki(mpkStatystyczny);

        // Assert
        await expect(karta.komorkaMpk(karta.wierszKomorkiMpk(mpkStatystyczny), KolumnaKomorkiMpk.RodzajMpk)).toHaveText(
          dane.rodzajStatystycznego,
        );
        await expect(karta.pole(EtykietaPola.NazwaPelna)).toHaveText(`${nazwaPelna}${dane.sufiksStatystycznej}`);
        await expect(karta.pole(EtykietaPola.AdresSiedziby)).toHaveText(adresGlownej);
        await expect(karta.pole(EtykietaPola.MpkGlowny)).toHaveText(new RegExp(`^${mpkGlowny.charAt(0)}`));
      },
    );

    test(
      'TC-236 Rodzaj MPK jednostki głównej KOC',
      { tag: ['@TC-236', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);

        // Arrange
        const { mpkGlowny, mpkStatystyczny } = await zakonczoneUtworzenieKoc(
          dashboardPage,
          dashboardRoli,
          zgloszeniaDoWycofania,
          'TC-236',
        );
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const rejestr = await uzytkownik.otworzRejestrJednostek();

        // Act
        const karta = await rejestr.otworzKarteJednostki(mpkGlowny);

        // Assert
        await expect(karta.komorkaMpk(karta.wierszKomorkiMpk(mpkGlowny), KolumnaKomorkiMpk.RodzajMpk)).toHaveText(
          dane.rodzajGlownego,
        );
        await expect(karta.komorkaMpk(karta.wierszKomorkiMpk(mpkStatystyczny), KolumnaKomorkiMpk.RodzajMpk)).toHaveText(
          dane.rodzajStatystycznego,
        );
      },
    );

    test(
      'TC-237 Parametry KOC z literą Y – region O-ZSI, numer regionu, numer rozliczeniowy',
      { tag: ['@TC-237', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        // Arrange
        const { parametryzacja } = await utworzenieWParametryzacji(
          dashboardPage,
          dashboardRoli,
          zgloszeniaDoWycofania,
          'TC-237',
          dane.typKoc,
        );

        // Act
        await parametryzacja.pole(PoleParametryzacji.Jo1).fill(zbudujNumeryTestowe().jo1);

        // Assert
        await expect(parametryzacja.pole(PoleParametryzacji.RegionOzsi)).toHaveValue(dane.regionOzsiKocY);
        await expect(parametryzacja.pole(PoleParametryzacji.NumerRegionu).locator('option:checked')).toHaveText(
          dane.numerRegionuKocY,
        );
        await expect(parametryzacja.pole(PoleParametryzacji.NumerRozliczeniowy).locator('option')).toHaveText(
          dane.numeryRozliczenioweKoc,
        );
      },
    );

    test(
      'TC-238 Parametry KOC z literą Z – region O-ZSI i numer regionu',
      { tag: ['@TC-238', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        // Arrange
        const zglaszajacy = await dashboardRoli(Rola.ZglaszajacyKocSjoPion);
        const { adres } = await zlozUtworzenieZJednostkamiWewnetrznymi(
          zglaszajacy,
          dane.typKoc,
          dane.nowaJednostka,
          zgloszeniaDoWycofania,
          'TC-238',
          ['Nie'],
        );
        const parametryzacja = await przejmijIOtworzParametryzacje(dashboardPage, adres);
        const { jo1, ps } = zbudujNumeryTestowe();
        await expect(parametryzacja.literaJo1()).toHaveText(dane.literaZ);

        // Act
        await parametryzacja.pole(PoleParametryzacji.Jo1).fill(jo1);
        await parametryzacja.pole(PoleParametryzacji.NrPs).fill(ps);

        // Assert
        await expect(parametryzacja.pole(PoleParametryzacji.RegionOzsi)).toHaveValue(`${dane.literaZ}${jo1}`);
        await expect(parametryzacja.pole(PoleParametryzacji.NumerRegionu).locator('option:checked')).toHaveText(ps);
      },
    );

    test(
      'TC-239 Parametry SJO – litera Z, numer rozliczeniowy, statystyczna H',
      { tag: ['@TC-239', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        // Arrange
        const zglaszajacy = await dashboardRoli(Rola.ZglaszajacyKocSjoPion);
        const { adres } = await zlozUtworzenieTypu(
          zglaszajacy,
          dane.typSjo,
          dane.nowaJednostka,
          zgloszeniaDoWycofania,
          'TC-239',
          true,
        );

        // Act
        const parametryzacja = await przejmijIOtworzParametryzacje(dashboardPage, adres);

        // Assert
        await expect(parametryzacja.literaJo1()).toHaveText(dane.literaZ);
        await expect(parametryzacja.pole(PoleParametryzacji.NumerRozliczeniowy).locator('option:checked')).toHaveText(
          dane.numerRozliczeniowySjo,
        );
        await expect(
          parametryzacja
            .pole(PoleParametryzacji.RodzajMpk, RekordParametryzacji.Statystyczny)
            .locator('option:checked'),
        ).toHaveText(new RegExp(`^${dane.rodzajStatystycznego}`));
      },
    );

    test(
      'TC-240 Okres obowiązywania i wartości neutralne NIP/PID',
      {
        tag: ['@TC-240', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: {
          type: 'założenie',
          description:
            'Karta jednostki nie ma pól „Ważne od / do” ani „PID” w znanym układzie (dev 23.11.2026: „NIP”, „PID / C…”) – „Ważne do” sprawdzane w treści karty, NIP polem karty.',
        },
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);

        // Arrange
        const { mpkGlowny } = await zakonczoneUtworzenieKoc(
          dashboardPage,
          dashboardRoli,
          zgloszeniaDoWycofania,
          'TC-240',
        );
        const rejestr = await dashboardPage.otworzRejestrJednostek();

        // Act
        const karta = await rejestr.otworzKarteJednostki(mpkGlowny);

        // Assert
        await expect(karta.pole('NIP')).toHaveText(dane.nip);
        await expect(karta.page.getByRole('main')).toContainText(dane.wazneDo);
        await expect(karta.page.getByRole('main')).toContainText(dane.pid);
      },
    );

    test(
      'TC-241 Zapis parametryzacji bez zakończenia',
      {
        tag: ['@TC-241', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@P-42'],
        annotation: {
          type: 'założenie',
          description:
            'P-42 (18.11): jednostka widoczna w Rejestrze po zapisie parametryzacji; jej status przed „Zakończ” – P-55 (otwarte), niesprawdzany. Brak maila o zakończeniu – TS_24 (brak skrzynek).',
        },
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);

        // Arrange
        const { adres, nazwaPelna, parametryzacja } = await utworzenieWParametryzacji(
          dashboardPage,
          dashboardRoli,
          zgloszeniaDoWycofania,
          'TC-241',
          dane.typSjo,
        );
        const numery = zbudujNumeryTestowe();
        await parametryzacja.wpiszNumery(numery);

        // Act
        await parametryzacja.zapisz();

        // Assert
        const podglad = await dashboardPage.otworzZgloszenie(adres);
        await expect(podglad.status(StatusZgloszenia.Zaakceptowane)).toBeVisible();
        await dashboardPage.goto();
        await dashboardPage.poWczytaniuKolejek();
        await dashboardPage.pokazZgloszenia(KafelekZgloszen.CzekaNaSap);
        await dashboardPage.wyszukajWKolejce(nazwaPelna);
        const wiersz = dashboardPage.wierszKolejki(nazwaPelna);
        await expect(dashboardPage.komorkaKolejki(wiersz, KolumnaKolejki.Status)).toHaveText(
          StatusZgloszenia.Zaakceptowane,
        );
        const rejestr = await dashboardPage.otworzRejestrJednostek();
        await rejestr.wyszukajJednostke(`${dane.literaZ}${numery.jo1}${dane.jo2Glowny}${dane.jo3}`);
      },
    );

    test(
      'TC-242 Zakończenie bez wpisanego MPK',
      {
        tag: ['@TC-242', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: {
          type: 'założenie',
          description:
            '„Zakończ” na podglądzie bez zapisanej parametryzacji. Oznaczenie pola MPK jako wymaganego – na ekranie parametryzacji („This field is required.” przy JO1, dev 23.11.2026).',
        },
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        // Arrange
        const { adres } = await utworzenieWParametryzacji(
          dashboardPage,
          dashboardRoli,
          zgloszeniaDoWycofania,
          'TC-242',
          dane.typKoc,
        );
        const podglad = await dashboardPage.otworzZgloszenie(adres);

        // Act
        await podglad.sprobujZakonczyc();

        // Assert
        const poProbie = await podglad.otworzPonownie();
        await expect(poProbie.status(StatusZgloszenia.Zaakceptowane)).toBeVisible();
        const parametryzacja = await poProbie.otworzParametryzacje();
        await parametryzacja.sprobujZapisac();
        await expect(parametryzacja.kontener(PoleParametryzacji.Jo1)).toContainText('This field is required.');
      },
    );

    test(
      'TC-243 Historia jednostki po utworzeniu',
      {
        tag: ['@TC-243', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: {
          type: 'założenie',
          description:
            'Wpis „Utworzenie” z podstawą = numer zgłoszenia „ZG/<rok>/<RequestId>” (jak „Zmiana danych”, TS_22) – dla utworzenia niezweryfikowane.',
        },
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);

        // Arrange
        const loginAdministratora = await dashboardPage.zalogowanyLogin();
        const { mpkGlowny, podglad } = await zakonczoneUtworzenieKoc(
          dashboardPage,
          dashboardRoli,
          zgloszeniaDoWycofania,
          'TC-243',
        );
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const rejestr = await uzytkownik.otworzRejestrJednostek();

        // Act
        const karta = await rejestr.otworzKarteJednostki(mpkGlowny);

        // Assert
        await expect(karta.kolumnaHistorii(KolumnaHistorii.RodzajZmiany).first()).toHaveText(
          dane.rodzajHistoriiUtworzenie,
        );
        await expect(karta.kolumnaHistorii(KolumnaHistorii.Podstawa).first()).toHaveText(podglad.numer(ROK));
        await expect(karta.kolumnaHistorii(KolumnaHistorii.Wprowadzil).first()).toHaveText(loginAdministratora);
      },
    );
  },
);

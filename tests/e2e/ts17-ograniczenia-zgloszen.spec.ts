import { znajdzKonto } from '../../src/config/konta';
import { BRAK_KONTA_KOC } from '../../src/data/blokady';
import { dataZaDni, zbudujDaneZgloszenia } from '../../src/data/builders/zgloszenie.builder';
import * as ts17Dane from '../../src/data/json/ts17-ograniczenia-zgloszen.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs17 } from '../../src/data/types/zgloszenia.types';
import { expect, test } from '../../src/fixtures';
import { PodgladZgloszeniaPage, StatusZgloszenia } from '../../src/pages/podglad-zgloszenia.page';
import { PoleZmiany, RodzajZgloszenia, ZgloszeniePage } from '../../src/pages/zgloszenie.page';

const dane: DaneTs17 = ts17Dane;

// Administrator (P-38) – zgłasza i obsługuje (obsługa w osobnym kontekście). Role sprawdzane w przypadkach uprawnień
// (TC-117 – TC-119) otwiera `dashboardRoli`.
test.use({ rola: Rola.Administrator });

// Zgłoszenia blokują jednostkę – testy po kolei, żeby nie wybrały tej samej wolnej JT. Obieg z Administratorem jest długi.
test.describe.configure({ mode: 'default', timeout: 240_000 });

const ZALOZENIE_DANYCH = {
  type: 'założenie',
  description:
    'Jednostka = pierwsza aktywna JT z Rejestru bez otwartego zgłoszenia; nazwy i uzasadnienia z datą i godziną (builder). Otwarte zgłoszenia fixture wycofuje po teście.',
};

/**
 * Numer zgłoszenia (RequestId) z adresu podglądu.
 * @param adres - adres podglądu zgłoszenia
 * @returns numer zgłoszenia
 */
function numerZgloszenia(adres: string): string {
  return new URL(adres).searchParams.get('RequestId') ?? '';
}

test.describe(
  'TS_17 – Ograniczenia składania zgłoszeń zmiany i likwidacji',
  { tag: ['@TS_17', '@BR-ADM-01', '@BR-KAT-04', '@PO-24', '@KO-4.2', '@KO-4.3', '@KO-4.6'] },
  () => {
    test(
      'TC-117 Użytkownik podstawowy nie zgłasza zmiany KOC z karty',
      {
        tag: ['@TC-117', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: { type: 'założenie', description: 'KOC Y2D10000 (TS_04, tylko odczyt).' },
      },
      async ({ dashboardRoli }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const rejestr = await uzytkownik.otworzRejestrJednostek();

        // Act
        const karta = await rejestr.otworzKarteJednostki(dane.mpkKoc);

        // Assert
        await expect(karta.przyciskZglosZmiane).toHaveCount(0);
        await expect(karta.przyciskZglosLikwidacje).toHaveCount(0);
      },
    );

    test(
      'TC-118 Użytkownik podstawowy nie otworzy zgłoszenia zmiany KOC przez URL',
      {
        tag: ['@TC-118', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          {
            type: 'założenie',
            description:
              'P-71: adres formularza z wybraną jednostką = adres „Zgłoś zmianę” z karty (`Request?RequestId=0&PresetOrgUnitId=<UnitId>&PresetOperationCode=Change`) – zbudowany z UnitId karty KOC zamiast kopiowania z sesji „Zgłaszający KOC/SJO/Pion” (brak konta).',
          },
          {
            type: 'do analizy',
            description:
              'Dev 20.11.2026: formularz otwiera się bez wybranej KOC z komunikatem „Nie udało się pobrać jednostki.” – przyjęte jako informacja o braku uprawnień; treść do potwierdzenia (P-18), oczekiwano komunikatu o uprawnieniach.',
          },
        ],
      },
      async ({ dashboardRoli }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const rejestr = await uzytkownik.otworzRejestrJednostek();
        const kartaKoc = await rejestr.otworzKarteJednostki(dane.mpkKoc);
        const adres = dane.adresFormularzaZmiany.replace('{id}', kartaKoc.identyfikatorJednostki());
        const page = uzytkownik.page;

        // Act
        await page.goto(adres);

        // Assert
        const formularz = new ZgloszeniePage(page);
        await expect(formularz.komunikatWalidacji(dane.komunikatBrakuJednostki)).toBeVisible();
        await expect(formularz.wybranaJednostka).toHaveCount(0);
        await expect(formularz.linkWyboruPol).toHaveCount(0);
      },
    );

    test(
      'TC-119 Zgłaszający KOC/SJO/Pion nie zgłasza zmiany jednostki spoza swoich typów',
      { tag: ['@TC-119', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardRoli }) => {
        test.fixme(!znajdzKonto(Rola.ZglaszajacyKocSjoPion), BRAK_KONTA_KOC);

        // Arrange
        // TODO [ZAŁOŻENIE]: MPK aktywnej agencji (jednostka spoza typów KOC/SJO/Pion) – po założeniu konta.
        const zglaszajacy = await dashboardRoli(Rola.ZglaszajacyKocSjoPion);
        const formularz = await zglaszajacy.otworzNoweZgloszenie(RodzajZgloszenia.Zmiana);

        // Act
        const opcje = await formularz.wyszukajJednostke(dane.mpkKoc);

        // Assert
        await expect(formularz.brakWynikowWyszukiwania).toBeVisible();
        await expect(opcje).toHaveCount(0);
      },
    );

    test(
      'TC-120 Drugie zgłoszenie dla jednostki z otwartym zgłoszeniem',
      {
        tag: ['@TC-120', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          ZALOZENIE_DANYCH,
          {
            type: 'założenie',
            description:
              'Karta jednostki z otwartym zgłoszeniem nie ma „Zgłoś likwidację” – próba przez „+ Nowe zgłoszenie” → Likwidacja (jednostka jest w wynikach). P-18: treść komunikatu z dev.',
          },
        ],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const zgloszenie = zbudujDaneZgloszenia('TC-120');
        const { mpk, podglad } = await dashboardPage.zglosZmianeNazwyDlugiejWolnejJednostki(
          dane.filtryAktywnejJt,
          zgloszenie.nazwaDluga,
          zgloszenie.uzasadnienie,
          dataZaDni(dane.dniDoZmiany),
        );
        zgloszeniaDoWycofania.push(podglad.adres());
        const numer = numerZgloszenia(podglad.adres());
        const formularz = await dashboardPage.otworzNoweZgloszenie(RodzajZgloszenia.Likwidacja);
        await formularz.wybierzJednostke(mpk);
        await formularz.kalendarz.ustaw(dataZaDni(dane.dniDoLikwidacji));
        await formularz.uzasadnienie.fill(zbudujDaneZgloszenia('TC-120').uzasadnienie);

        // Act
        await formularz.sprobujWyslac();

        // Assert
        await expect(formularz.komunikat).toHaveText(dane.komunikatOtwartegoZgloszenia.replace('{numer}', numer));
        await expect(formularz.page).toHaveURL(/\/Request$/);
      },
    );

    test(
      'TC-121 Drugie zgłoszenie przy zgłoszeniu w statusie „Zwrócone do poprawy”',
      {
        tag: ['@TC-121', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e],
        annotation: [
          ZALOZENIE_DANYCH,
          { type: 'założenie', description: 'PO-24: „Zwrócone do poprawy” liczone jako otwarte.' },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        // Arrange
        const zgloszenie = zbudujDaneZgloszenia('TC-121');
        const { mpk, podglad } = await dashboardPage.zglosZmianeNazwyDlugiejWolnejJednostki(
          dane.filtryAktywnejJt,
          zgloszenie.nazwaDluga,
          zgloszenie.uzasadnienie,
          dataZaDni(dane.dniDoZmiany),
        );
        const adres = podglad.adres();
        zgloszeniaDoWycofania.push(adres);
        const administrator = await dashboardRoli(Rola.Administrator);
        await administrator.page.goto(adres);
        const podgladAdministratora = new PodgladZgloszeniaPage(administrator.page);
        await podgladAdministratora.expectLoaded();
        await podgladAdministratora.przejmij();
        await podgladAdministratora.zwrocDoPoprawy(zgloszenie.uzasadnienie);
        const formularz = await dashboardPage.otworzNoweZgloszenie(RodzajZgloszenia.Zmiana);
        await formularz.wybierzJednostke(mpk);
        await formularz.zmien(PoleZmiany.NazwaKrotka, zgloszenie.nazwaKrotka);
        await formularz.kalendarz.ustaw(dataZaDni(dane.dniDoZmiany));
        await formularz.uzasadnienie.fill(zgloszenie.uzasadnienie);

        // Act
        await formularz.sprobujWyslac();

        // Assert
        await expect(formularz.komunikat).toHaveText(
          dane.komunikatOtwartegoZgloszenia.replace('{numer}', numerZgloszenia(adres)),
        );
        await expect(formularz.page).toHaveURL(/\/Request$/);
      },
    );

    test(
      'TC-122 Nowe zgłoszenie po zakończeniu poprzedniego',
      {
        tag: ['@TC-122', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: [
          ZALOZENIE_DANYCH,
          {
            type: 'założenie',
            description:
              'Poprzednie zgłoszenie kończy Administrator pełnym obiegiem (przejęcie → akceptacja → „Zapisz zmiany w jednostce”, tryb ręczny SAP – nic nie jest wysyłane). Zmiany nie da się cofnąć – nazwa długa JT zostaje zmieniona na dev, a zgłaszający dostaje mail o akceptacji.',
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        // Arrange
        const poprzednie = zbudujDaneZgloszenia('TC-122');
        const { mpk, podglad } = await dashboardPage.zglosZmianeNazwyDlugiejWolnejJednostki(
          dane.filtryAktywnejJt,
          poprzednie.nazwaDluga,
          poprzednie.uzasadnienie,
          dataZaDni(dane.dniDoZmiany),
        );
        const administrator = await dashboardRoli(Rola.Administrator);
        await administrator.page.goto(podglad.adres());
        const podgladAdministratora = new PodgladZgloszeniaPage(administrator.page);
        await podgladAdministratora.expectLoaded();
        await podgladAdministratora.przejmij();
        const zakonczone = await (await podgladAdministratora.zaakceptuj()).zapiszZmianyWJednostce();
        await expect(zakonczone.status(StatusZgloszenia.Zakonczone)).toBeVisible();
        const nowe = zbudujDaneZgloszenia('TC-122');
        const formularz = await dashboardPage.otworzNoweZgloszenie(RodzajZgloszenia.Zmiana);
        await formularz.wybierzJednostke(mpk);
        await formularz.zmien(PoleZmiany.NazwaKrotka, nowe.nazwaKrotka);
        await formularz.kalendarz.ustaw(dataZaDni(dane.dniDoZmiany));

        // Act
        const nowyPodglad = await formularz.wyslij(nowe.uzasadnienie);
        zgloszeniaDoWycofania.push(nowyPodglad.adres());

        // Assert
        await expect(nowyPodglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
      },
    );

    test(
      'TC-123 Administrator nie edytuje danych jednostki bez zgłoszenia',
      {
        tag: ['@TC-123', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: {
          type: 'założenie',
          description:
            'K-16 / P-52: [FIG] 13.10 – rejestr bez edycji, zmiany tylko przez zgłoszenie (BR-ADM-02 kryt. 1 dopuszcza edycję – rozstrzygnięte na korzyść [FIG]). Akcje edycji = przyciski/linki „Edytuj”, „Zapisz”, „Usuń”, „Zmień dane”.',
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        const rejestr = await dashboardPage.otworzRejestrJednostek();
        const wiersz = await rejestr.wyszukajJednostke(dane.mpkKoc);
        const akcjaEdycji = new RegExp(dane.wzorzecAkcjiEdycji, 'i');
        await expect(wiersz.getByRole('link', { name: akcjaEdycji })).toHaveCount(0);

        // Act
        const karta = await rejestr.otworzKarte(wiersz);

        // Assert
        const main = karta.page.getByRole('main');
        await expect(main.getByRole('button', { name: akcjaEdycji })).toHaveCount(0);
        await expect(main.getByRole('link', { name: akcjaEdycji })).toHaveCount(0);
        await expect(main.getByRole('textbox')).toHaveCount(0);
      },
    );
  },
);

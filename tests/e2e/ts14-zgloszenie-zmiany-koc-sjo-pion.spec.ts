import { dataZaDni, zbudujDaneZgloszenia } from '../../src/data/builders/zgloszenie.builder';
import * as ts14Dane from '../../src/data/json/ts14-zgloszenie-zmiany-koc-sjo-pion.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs14 } from '../../src/data/types/zgloszenia.types';
import type { UstawieniaFiltrow } from '../../src/components/panel-filtrow.component';
import { expect, test } from '../../src/fixtures';
import type { DashboardPage } from '../../src/pages/dashboard.page';
import { EtykietaPola, type KartaJednostkiPage } from '../../src/pages/karta-jednostki.page';
import { StatusZgloszenia } from '../../src/pages/podglad-zgloszenia.page';
import { PoleZmiany, RodzajZgloszenia, type ZgloszeniePage } from '../../src/pages/zgloszenie.page';

const dane: DaneTs14 = ts14Dane;

// P-38 (zmiana 25.11.2026): na potrzeby testów Administrator może wykonać wszystkie czynności, także zgłoszenia KOC/SJO/Pion.
test.use({ rola: Rola.Administrator });

// Zgłoszenia blokują jednostkę do czasu obsługi – testy po kolei w jednym workerze, żeby dwa testy nie wybrały tej samej
// wolnej jednostki (jak TS_13). Dobór jednostki przegląda karty na dev – dłuższy limit testu.
test.describe.configure({ mode: 'default', timeout: 180_000 });

const ZALOZENIE_ROLI = {
  type: 'założenie',
  description:
    'P-38 (zmiana 25.11.2026): na potrzeby testów Administrator może wszystko – scenariusz działa jako Administrator zamiast „Zgłaszający KOC/SJO/Pion”. Administrator otwiera „Nowe zgłoszenie” kafelkiem „Nowe zgłoszenie – jednostka techniczna +” (ten sam formularz z listą „Rodzaj zgłoszenia*”, P-70).',
};

const ZALOZENIE_DANYCH = {
  type: 'założenie',
  description:
    'Jednostki z arkusza („Departament Analiz Kredytowych”, „Centrum Rozliczeń”, „Pion Bankowości Cyfrowej”) nie istnieją na dev – testy biorą pierwszą aktywną jednostkę danego typu bez otwartego zgłoszenia i wybierają ją w formularzu po MPK. Wartości z datą i godziną (builder); wysłane zgłoszenie fixture wycofuje po teście.',
};

/**
 * Otwiera kartę pierwszej aktywnej jednostki (wg filtrów) bez otwartego zgłoszenia.
 * @param dashboardPage - dashboard zalogowanego użytkownika
 * @param filtry - filtry Rejestru (typ, status, region)
 * @returns karta jednostki z akcją „Zgłoś zmianę”
 */
async function otworzKarteWolnejJednostki(
  dashboardPage: DashboardPage,
  filtry: UstawieniaFiltrow,
): Promise<KartaJednostkiPage> {
  const rejestr = await dashboardPage.otworzRejestrJednostek();
  return rejestr.otworzKarteBezOtwartegoZgloszenia(filtry);
}

/**
 * „Nowe zgłoszenie” → „Zmiana” → wybór pierwszej wolnej jednostki (wg filtrów) po MPK.
 * @param dashboardPage - dashboard zalogowanego użytkownika
 * @param filtry - filtry Rejestru (typ, status, region)
 * @returns formularz zmiany z wybraną jednostką
 */
async function otworzZmianeWolnejJednostki(
  dashboardPage: DashboardPage,
  filtry: UstawieniaFiltrow,
): Promise<ZgloszeniePage> {
  const karta = await otworzKarteWolnejJednostki(dashboardPage, filtry);
  const mpk = (await karta.pole(EtykietaPola.MpkGlowny).innerText()).trim();
  const formularz = await dashboardPage.otworzNoweZgloszenie(RodzajZgloszenia.Zmiana);
  await formularz.wybierzJednostke(mpk);
  return formularz;
}

test.describe(
  'TS_14 – Zgłoszenie zmiany danych KOC, SJO i Pionu',
  { tag: ['@TS_14', '@BR-ZGL-01', '@BR-ZGL-02', '@BR-ZGL-09', '@BR-PAR-02', '@KO-14'] },
  () => {
    test(
      'TC-97 Zgłaszający KOC/SJO/Pion zgłasza zmianę jednostki technicznej',
      {
        tag: ['@TC-97', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: [ZALOZENIE_ROLI, ZALOZENIE_DANYCH],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const zgloszenie = zbudujDaneZgloszenia('TC-97');
        const formularz = await otworzZmianeWolnejJednostki(dashboardPage, dane.filtryAktywnejJt);
        // Te same pola co w roli „Użytkownik podstawowy” (TS_13, „Wybierz co zmieniasz”) – warunek przypadku.
        for (const pole of Object.values(PoleZmiany).filter((p) => p !== PoleZmiany.TypJednostki)) {
          await expect(formularz.poleWyboru(pole), pole).toBeVisible();
        }
        await formularz.zmien(PoleZmiany.NazwaDluga, zgloszenie.nazwaDluga);
        await formularz.kalendarz.ustaw(dataZaDni(dane.dniDoZmiany));

        // Act
        const podglad = await formularz.wyslij(zgloszenie.uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());

        // Assert
        await podglad.expectLoaded();
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await expect(podglad.daneZgloszenia).toContainText(RodzajZgloszenia.Zmiana);
        await expect(podglad.daneZgloszenia).toContainText(dane.typJednostkiJt);
        await expect(podglad.wierszZmiany(dane.poleWPodgladzieNazwyDlugiej, zgloszenie.nazwaDluga)).toBeVisible();
      },
    );

    test(
      'TC-397 Wybór rodzaju zgłoszenia „Zmiana” w nowym zgłoszeniu',
      {
        tag: [
          '@TC-397',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.smoke,
          TAGI.kwalifikacja.regresja,
          '@KO-1',
        ],
        annotation: [
          ZALOZENIE_ROLI,
          {
            type: 'do analizy',
            description:
              'Dev 25.11.2026: opcje „Rodzaj zgłoszenia*” to „Utworzenie”, „Zmiana”, „Likwidacja” – arkusz i P-70 pkt 4 („do potwierdzenia”) zakładają „Dodanie”. Test sprawdza etykiety z aplikacji.',
          },
        ],
      },
      async ({ dashboardPage }) => {
        // Arrange
        const formularz = await dashboardPage.otworzNoweZgloszenie(RodzajZgloszenia.Utworzenie);
        await expect(formularz.nazwaPelna).toBeVisible();

        // Act
        await formularz.wybierzRodzaj(RodzajZgloszenia.Zmiana);

        // Assert
        await expect(formularz.rodzajZgloszenia.getByRole('option')).toHaveText(dane.rodzajeZgloszenia);
        await expect(formularz.wybranyRodzaj(RodzajZgloszenia.Zmiana)).toHaveCount(1);
        await expect(formularz.poleJednostki).toBeVisible();
        await expect(formularz.nazwaPelna).toHaveCount(0);
        await expect(formularz.ulica).toHaveCount(0);
      },
    );
  },
);

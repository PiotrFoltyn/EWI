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
 * Administrator na dev (25.11.2026, przebieg z raportu): karty KOC / SJO / Pionu nie mają „Zgłoś zmianę” („Brak jednostki
 * bez otwartego zgłoszenia wśród 30 kart”), a wyszukiwarka formularza zmiany nie zwraca KOC (TC-399: 0 opcji).
 * Wg P-38 (zmiana 25.11.2026: na potrzeby testów Administrator może wszystko) to defekt – przypadki są pomijane
 * (`test.fixme`) do czasu poprawki; po niej wystarczy usunąć `test.fixme`.
 */
const DEFEKT_ROLI = {
  type: 'defekt',
  description:
    'Dev 25.11.2026 (Administrator): karty KOC/SJO/Pion bez „Zgłoś zmianę” (Rejestr: „Brak jednostki bez otwartego zgłoszenia wśród 30 kart”, Pion – przekroczony czas testu), wyszukiwarka formularza zmiany nie zwraca KOC (0 opcji). Wg P-38 (zmiana 25.11.2026) na potrzeby testów Administrator może wszystko – test pominięty (fixme) do czasu poprawki.',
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

/** Zmiany nazw KOC / SJO / Pionu – ten sam przebieg, inne jednostki i pola. */
const ZMIANY_NAZW = [
  {
    tc: 'TC-90',
    nazwa: 'Zgłoszenie zmiany nazw KOC',
    jednostka: dane.jednostki.koc,
    pola: [PoleZmiany.NazwaPelna, PoleZmiany.NazwaDluga, PoleZmiany.NazwaKrotka],
    tagi: [TAGI.priorytet.wysoki, TAGI.kwalifikacja.smoke, TAGI.kwalifikacja.regresja, '@KO-14.1', '@KO-14.2'],
  },
  {
    // TODO [ZAŁOŻENIE]: arkusz – zmiana adresu SJO; adres ma osobne reguły (TS_13 / TC-72), tu nazwa długa.
    tc: 'TC-92',
    nazwa: 'Zgłoszenie zmiany danych SJO',
    jednostka: dane.jednostki.sjo,
    pola: [PoleZmiany.NazwaDluga],
    tagi: [TAGI.priorytet.wysoki, TAGI.kwalifikacja.regresja],
  },
  {
    tc: 'TC-93',
    nazwa: 'Zgłoszenie zmiany danych Pionu',
    jednostka: dane.jednostki.pion,
    pola: [PoleZmiany.NazwaPelna, PoleZmiany.NazwaKrotka],
    tagi: [TAGI.priorytet.wysoki, TAGI.kwalifikacja.regresja],
  },
] as const;

test.describe(
  'TS_14 – Zgłoszenie zmiany danych KOC, SJO i Pionu',
  { tag: ['@TS_14', '@BR-ZGL-01', '@BR-ZGL-02', '@BR-ZGL-09', '@BR-PAR-02', '@KO-14'] },
  () => {
    for (const przypadek of ZMIANY_NAZW) {
      test(
        `${przypadek.tc} ${przypadek.nazwa}`,
        {
          tag: [`@${przypadek.tc}`, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, ...przypadek.tagi],
          annotation: [DEFEKT_ROLI, ZALOZENIE_DANYCH],
        },
        async ({ dashboardPage, zgloszeniaDoWycofania }) => {
          // Arrange
          const zgloszenie = zbudujDaneZgloszenia(przypadek.tc);
          const noweWartosci: Record<string, string> = {
            [PoleZmiany.NazwaPelna]: zgloszenie.nazwaPelna,
            [PoleZmiany.NazwaDluga]: zgloszenie.nazwaDluga,
            [PoleZmiany.NazwaKrotka]: zgloszenie.nazwaKrotka,
          };
          const formularz = await otworzZmianeWolnejJednostki(dashboardPage, przypadek.jednostka.filtry);
          for (const pole of przypadek.pola) {
            await formularz.zmien(pole, noweWartosci[pole] ?? '');
          }
          await formularz.kalendarz.ustaw(dataZaDni(dane.dniDoZmiany));

          // Act
          const podglad = await formularz.wyslij(zgloszenie.uzasadnienie);
          zgloszeniaDoWycofania.push(podglad.adres());

          // Assert
          await podglad.expectLoaded();
          await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
          await expect(podglad.daneZgloszenia).toContainText(RodzajZgloszenia.Zmiana);
          await expect(podglad.daneZgloszenia).toContainText(przypadek.jednostka.typWPodgladzie);
          for (const pole of przypadek.pola) {
            await expect(podglad.daneZgloszenia).toContainText(noweWartosci[pole] ?? '');
          }
        },
      );
    }

    test(
      'TC-91 Zgłoszenie zmiany typu KOC z departamentu na biuro',
      {
        tag: ['@TC-91', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: [
          DEFEKT_ROLI,
          ZALOZENIE_DANYCH,
          {
            type: 'założenie',
            description: 'P-20: treść podpowiedzi „i” przy „Typ jednostki” – do sprawdzenia w mailu.',
          },
        ],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        // TODO [ZAŁOŻENIE]: KOC typu „Departament” – filtr Rejestru nie rozróżnia departamentu i biura.
        const zgloszenie = zbudujDaneZgloszenia('TC-91');
        const formularz = await otworzZmianeWolnejJednostki(dashboardPage, dane.jednostki.koc.filtry);
        const podpowiedz = await formularz.pokazPodpowiedz(PoleZmiany.TypJednostki);
        await expect(podpowiedz).toContainText(dane.tc91.fragmentPodpowiedzi, { ignoreCase: true });
        await formularz.zmienTyp(dane.tc91.nowyTyp);
        await formularz.kalendarz.ustaw(dataZaDni(dane.dniDoZmiany));

        // Act
        const podglad = await formularz.wyslij(zgloszenie.uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());

        // Assert
        await podglad.expectLoaded();
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await expect(podglad.daneZgloszenia).toContainText(dane.tc91.nowyTyp);
      },
    );

    test(
      'TC-94 Dodanie jednostki wewnętrznej do SJO zgłoszeniem zmiany',
      {
        tag: ['@TC-94', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          DEFEKT_ROLI,
          ZALOZENIE_DANYCH,
          { type: 'założenie', description: 'P-21: jednostki wewnętrzne tylko dla jednostek z literą Z.' },
        ],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const zgloszenie = zbudujDaneZgloszenia('TC-94');
        const formularz = await otworzZmianeWolnejJednostki(dashboardPage, dane.tc94.filtry);
        await expect(formularz.informacjaJednostekWewnetrznych).toBeVisible();
        await formularz.przyciskDodajJednostkeWewnetrzna.click();
        await formularz.jednostkiWewnetrzne.wypelnij(1, zgloszenie.nazwaPelna);
        await formularz.kalendarz.ustaw(dataZaDni(dane.dniDoZmiany));

        // Act
        const podglad = await formularz.wyslij(zgloszenie.uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());

        // Assert
        await podglad.expectLoaded();
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await expect(podglad.daneZgloszenia).toContainText(zgloszenie.nazwaPelna);
      },
    );

    test(
      'TC-95 Zgłoszenie jednostek wewnętrznych z karty KOC „do dodania później”',
      {
        tag: ['@TC-95', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: [
          DEFEKT_ROLI,
          {
            type: 'założenie',
            description:
              'Warunek: KOC utworzona z literą Z i odpowiedzią „Nie – dodam później” (TS_29) – przyjęto pierwszą wolną KOC z literą Z; przycisk na karcie pozostaje (P-70 pkt 3).',
          },
        ],
      },
      async ({ dashboardPage }) => {
        // Arrange
        // TODO [ZAŁOŻENIE]: rozpoznanie KOC „do dodania później” – brak filtra w Rejestrze; do ustalenia na koncie roli.
        const karta = await otworzKarteWolnejJednostki(dashboardPage, dane.jednostki.koc.filtry);

        // Act
        const formularz = await karta.zglosJednostkiWewnetrzne();

        // Assert
        await expect(formularz.wybranyRodzaj(RodzajZgloszenia.Zmiana)).toHaveCount(1);
        await expect(formularz.wybranaJednostka).toBeVisible();
        await expect(formularz.przyciskDodajJednostkeWewnetrzna).toBeVisible();
      },
    );

    test(
      'TC-96 Brak dodawania jednostek wewnętrznych dla KOC z literą Y',
      {
        tag: ['@TC-96', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e],
        annotation: [
          DEFEKT_ROLI,
          ZALOZENIE_DANYCH,
          { type: 'założenie', description: 'P-21: jednostki wewnętrzne tylko dla jednostek z literą Z.' },
        ],
      },
      async ({ dashboardPage }) => {
        // Arrange
        const karta = await otworzKarteWolnejJednostki(dashboardPage, dane.tc96.filtry);
        const mpk = (await karta.pole(EtykietaPola.MpkGlowny).innerText()).trim();
        const formularz = await dashboardPage.otworzNoweZgloszenie(RodzajZgloszenia.Zmiana);

        // Act
        await formularz.wybierzJednostke(mpk);

        // Assert
        await expect(formularz.linkWyboruPol).toBeVisible();
        await expect(formularz.przyciskDodajJednostkeWewnetrzna).toHaveCount(0);
        await expect(formularz.informacjaJednostekWewnetrznych).toHaveCount(0);
      },
    );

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

    test(
      'TC-399 Wyszukiwarka zgłoszenia zmiany pokazuje tylko typy dozwolone dla roli',
      {
        tag: [
          '@TC-399',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.negatywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.regresja,
          '@BR-ADM-01',
        ],
        annotation: [
          DEFEKT_ROLI,
          {
            type: 'założenie',
            description: 'P-70: jednostka niedozwolona dla roli nie pojawia się w wynikach (analogicznie do P-18).',
          },
        ],
      },
      async ({ dashboardPage }) => {
        // Arrange
        const mpkOddzialu = await (
          await dashboardPage.otworzRejestrJednostek()
        ).mpkPierwszejJednostki(dane.tc399.filtryOddzialu);
        const mpkKoc = await (await dashboardPage.otworzRejestrJednostek()).mpkPierwszejJednostki(dane.tc399.filtryKoc);
        const formularz = await dashboardPage.otworzNoweZgloszenie(RodzajZgloszenia.Zmiana);

        // Act
        await formularz.wyszukajJednostke(mpkOddzialu);

        // Assert
        await expect(formularz.brakWynikowWyszukiwania).toBeVisible();
        await formularz.page.reload();
        await formularz.expectLoaded();
        await formularz.wybierzRodzaj(RodzajZgloszenia.Zmiana);
        await expect(await formularz.wyszukajJednostke(mpkKoc)).toHaveCount(1);
      },
    );
  },
);

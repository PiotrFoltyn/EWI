import * as path from 'node:path';
import { dataEwi, dataPl } from '../../src/components/kalendarz.component';
import { dataZaDni, zbudujDaneZgloszenia } from '../../src/data/builders/zgloszenie.builder';
import * as ts13Dane from '../../src/data/json/ts13-zgloszenie-zmiany-jt.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs13 } from '../../src/data/types/zgloszenia.types';
import { expect, test } from '../../src/fixtures';
import type { DashboardPage } from '../../src/pages/dashboard.page';
import { EtykietaPola, type KartaJednostkiPage } from '../../src/pages/karta-jednostki.page';
import { StatusZgloszenia } from '../../src/pages/podglad-zgloszenia.page';
import { PoleZmiany, RodzajZgloszenia, type ZgloszeniePage } from '../../src/pages/zgloszenie.page';

const dane: DaneTs13 = ts13Dane;

// Administrator – scenariusz nie sprawdza uprawnień (zasada: domyślnie konto Administratora, P-38).
test.use({ rola: Rola.Administrator });

// Zgłoszenia blokują jednostkę do czasu obsługi – testy po kolei w jednym workerze, żeby dwa testy nie wybrały tej samej
// wolnej JT (jak TS_06). Dobór jednostki przegląda karty na dev (wolne) – dłuższy limit testu.
test.describe.configure({ mode: 'default', timeout: 180_000 });

const KATALOG_PLIKOW = path.join(__dirname, '../../src/data/pliki');

const ZALOZENIE_DANYCH = {
  type: 'założenie',
  description:
    'Zamiast „JT – archiwum dokumentów” (brak na dev) – pierwsza aktywna JT z Rejestru bez otwartego zgłoszenia. Wartości z datą i godziną (builder); wysłane zgłoszenie fixture wycofuje po teście.',
};

const ZALOZENIE_NOWEGO_ZGLOSZENIA = {
  type: 'założenie',
  description:
    'P-70 (zmiana 20.11): „+ Nowe zgłoszenie” na dashboardzie → „Rodzaj zgłoszenia*” = Zmiana → wyszukanie jednostki. Przypadki, które zaczynają się „na formularzu z wybraną JT”, otwierają go z karty jednostki („Zgłoś zmianę”) – ten sam formularz.',
};

/**
 * Otwiera formularz zmiany pierwszej aktywnej jednostki technicznej bez otwartego zgłoszenia (karta → „Zgłoś zmianę”).
 * @param dashboardPage - dashboard zalogowanego użytkownika
 * @returns formularz zgłoszenia zmiany z wybraną jednostką
 */
async function otworzFormularzZmianyJt(dashboardPage: DashboardPage): Promise<ZgloszeniePage> {
  const karta = await otworzKarteWolnejJt(dashboardPage);
  return karta.zglosZmiane();
}

/**
 * Otwiera kartę pierwszej aktywnej jednostki technicznej bez otwartego zgłoszenia.
 * @param dashboardPage - dashboard zalogowanego użytkownika
 * @returns karta jednostki z akcją „Zgłoś zmianę”
 */
async function otworzKarteWolnejJt(dashboardPage: DashboardPage): Promise<KartaJednostkiPage> {
  const rejestr = await dashboardPage.otworzRejestrJednostek();
  return rejestr.otworzKarteBezOtwartegoZgloszenia(dane.filtryAktywnejJt);
}

test.describe(
  'TS_13 – Zgłoszenie zmiany danych jednostki technicznej',
  { tag: ['@TS_13', '@BR-ZGL-01', '@BR-ZGL-02', '@BR-PAR-02', '@BR-PAR-04', '@KO-14.1', '@KO-14.2'] },
  () => {
    test(
      'TC-71 Zgłoszenie zmiany nazwy długiej jednostki technicznej',
      {
        tag: [
          '@TC-71',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.smoke,
          TAGI.kwalifikacja.regresja,
          '@KO-1.5',
        ],
        annotation: [ZALOZENIE_DANYCH, ZALOZENIE_NOWEGO_ZGLOSZENIA],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const zgloszenie = zbudujDaneZgloszenia('TC-71');
        const jutro = dataZaDni(dane.dniDoZmiany);
        const karta = await otworzKarteWolnejJt(dashboardPage);
        const mpk = (await karta.pole(EtykietaPola.MpkGlowny).innerText()).trim();
        const formularz = await dashboardPage.otworzNoweZgloszenie(RodzajZgloszenia.Zmiana);
        await formularz.wybierzJednostke(mpk);
        await formularz.zmien(PoleZmiany.NazwaDluga, zgloszenie.nazwaDluga);
        const obecnaNazwa = await formularz.obecnaWartosc(PoleZmiany.NazwaDluga).inputValue();
        await formularz.kalendarz.ustaw(jutro);

        // Act
        const podglad = await formularz.wyslij(zgloszenie.uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());

        // Assert
        await expect(podglad.page).toHaveURL(/RequestId=[1-9]\d*/);
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        const wierszZmiany = podglad.wierszZmiany(dane.poleWPodgladzie.nazwaDluga, zgloszenie.nazwaDluga);
        await expect(wierszZmiany).toBeVisible();
        await expect(wierszZmiany).toContainText(obecnaNazwa);
        await dashboardPage.goto();
        // „Moje zgłoszenia” – 10 wierszy na stronę, domyślnie od najstarszych: świeże zgłoszenie dopiero po sortowaniu.
        await dashboardPage.poWczytaniuKolejek();
        await dashboardPage.sortujMojeZgloszeniaOdNajnowszych();
        const wierszMojegoZgloszenia = dashboardPage.wierszMojegoZgloszenia(zgloszenie.nazwaDluga);
        await expect(wierszMojegoZgloszenia).toHaveCount(1);
        await expect(wierszMojegoZgloszenia).toContainText(StatusZgloszenia.Zarejestrowane);
        await expect(wierszMojegoZgloszenia).toContainText(RodzajZgloszenia.Zmiana);
        await expect(wierszMojegoZgloszenia).toContainText(dataPl(dataZaDni(0)));
      },
    );

    test(
      'TC-72 Zgłoszenie zmiany adresu siedziby',
      {
        tag: ['@TC-72', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          ZALOZENIE_DANYCH,
          {
            type: 'założenie',
            description:
              'Nowy adres „ul. Chmielna <nr>, 00-805 Warszawa”: nr budynku z buildera (godzina i minuta przebiegu), żeby każdy przebieg zgłaszał inny adres; zmieniane są ulica, nr budynku i kod – przedrostek „ul.” i miasto „Warszawa” to wartości obecne JT na dev. Podgląd grupuje adres w 2 wiersze: „ulica, nr budynku i lokalu” oraz „kod pocztowy i miejscowość”. „Pozostałe dane nie występują jako zmiany” – sekcja bez ról tabeli, niesprawdzane (TODO: data-testid).',
          },
          {
            type: 'do analizy',
            description:
              'Dev 20.11 i 25.11.2026 (MCP): wiersz „Adres siedziby – kod pocztowy i miejscowość” ma „Było: 00-116 Warszawa”, „Będzie: 00-805” – bez miejscowości, choć wiersz ulicy zachowuje niezmieniony przedrostek („ul. Chmielna <nr>”); „Dane jednostki – Adres siedziby” pokazuje „Chmielna <nr>, 00-805” (bez „ul.” i miasta). Jawne podanie niezmienionego miasta blokuje wysyłkę („Pole Miejscowość nie zostało zmienione.”), więc adresu „… 00-805 Warszawa” nie da się zgłosić. Możliwy defekt (utrata miasta w SAP) – test czerwony do wyjaśnienia.',
          },
        ],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const { przedrostek, miasto, ulica, kodPocztowy } = dane.tc72;
        const zgloszenie = zbudujDaneZgloszenia('TC-72');
        const { nrBudynku } = zgloszenie;
        const formularz = await otworzFormularzZmianyJt(dashboardPage);
        await formularz.zmien(PoleZmiany.Ulica, ulica);
        await formularz.zmien(PoleZmiany.NrBudynku, nrBudynku);
        await formularz.zmien(PoleZmiany.KodPocztowy, kodPocztowy);
        await formularz.kalendarz.ustaw(dataZaDni(dane.dniDoZmiany));

        // Act
        const podglad = await formularz.wyslij(zgloszenie.uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        const { adresUlicaINumer, adresKodIMiejscowosc } = dane.poleWPodgladzie;
        await expect(podglad.wierszZmiany(adresUlicaINumer, `${przedrostek} ${ulica} ${nrBudynku}`)).toBeVisible();
        await expect(podglad.wierszZmiany(adresKodIMiejscowosc, `${kodPocztowy} ${miasto}`)).toBeVisible();
      },
    );

    test(
      'TC-73 Zgłoszenie zmiany pionu i obszaru',
      { tag: ['@TC-73', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e] },
      async ({ dashboardPage }) => {
        test.fixme(
          true,
          'P-62: formularz zmiany (dev 20.11.2026) i plik Pola_JT_KOC_SJO_PION nie mają pola „Pion / obszar” – brak danej do zaznaczenia.',
        );

        // Arrange
        // TODO [ZAŁOŻENIE]: pole „Pion / obszar”, lista pionów i treść informacji „bez zmiany MPK” – po decyzji P-62.
        const formularz = await otworzFormularzZmianyJt(dashboardPage);

        // Act
        const podglad = await formularz.wyslij(zbudujDaneZgloszenia('TC-73').uzasadnienie);

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
      },
    );

    test(
      'TC-74 Zgłoszenie zmiany uruchomione z karty jednostki',
      { tag: ['@TC-74', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e], annotation: ZALOZENIE_DANYCH },
      async ({ dashboardPage }) => {
        // Arrange
        const karta = await otworzKarteWolnejJt(dashboardPage);
        const mpk = (await karta.pole(EtykietaPola.MpkGlowny).innerText()).trim();

        // Act
        const formularz = await karta.zglosZmiane();

        // Assert
        await expect(formularz.wybranyRodzaj(RodzajZgloszenia.Zmiana)).toHaveCount(1);
        await expect(formularz.wybranaJednostka).toContainText(`MPK ${mpk}`);
        // Krok wyszukiwania pominięty: od razu dostępna sekcja „Wybierz co zmieniasz”.
        await expect(formularz.linkWyboruPol).toBeVisible();
        await expect(formularz.poleWyboru(PoleZmiany.NazwaPelna)).toBeEnabled();
      },
    );

    for (const kryterium of dane.tc75.kryteria) {
      test(
        `TC-75 Wyszukanie jednostki do zmiany po identyfikatorach – ${kryterium.nazwa}`,
        {
          tag: ['@TC-75', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
          annotation: [
            ZALOZENIE_NOWEGO_ZGLOSZENIA,
            {
              type: 'założenie',
              description:
                'P-17 (18.11): MPK, PS, O-ZSI – dokładnie; nazwa pełna – fragment; dodatkowo nazwa krótka. JT Y6170000 (stan dev 20.11.2026, tylko odczyt). Opcja listy ma postać „<PS> – <nazwa pełna>”.',
            },
            {
              type: 'defekt',
              description:
                'Dev 20.11 i 25.11.2026 (MCP): wyszukiwanie po O-ZSI (Y598) i nazwie krótkiej (BMP ZWS) zwraca „Brak wyników.” (Rejestr potwierdza: 9267 / Y6170000 / Y598, „BMP ZWS”) – testy tych kryteriów są czerwone.',
            },
          ],
        },
        async ({ dashboardPage }) => {
          // Arrange
          const formularz = await dashboardPage.otworzNoweZgloszenie(RodzajZgloszenia.Zmiana);

          // Act
          const opcje = await formularz.wyszukajJednostke(kryterium.fraza);

          // Assert
          await expect(opcje.filter({ hasText: dane.tc75.nazwaPelna }).first()).toBeVisible();
        },
      );
    }

    test(
      'TC-75 Wyszukanie jednostki do zmiany po identyfikatorach – informacja o jednostkach technicznych',
      {
        tag: ['@TC-75', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: {
          type: 'defekt',
          description:
            'Dev 20.11 i 25.11.2026 (MCP): pod polem „Jednostka (nazwa, MPK lub O-ZSI)” brak informacji „Możesz zgłosić zmianę tylko jednostki technicznej.”.',
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        const formularz = await dashboardPage.otworzNoweZgloszenie(RodzajZgloszenia.Utworzenie);

        // Act
        await formularz.wybierzRodzaj(RodzajZgloszenia.Zmiana);

        // Assert
        await expect(formularz.komunikatWalidacji(dane.tc75.informacjaPodPolem)).toBeVisible();
      },
    );

    test(
      'TC-76 Brak możliwości wyboru jednostki innej niż techniczna',
      {
        tag: ['@TC-76', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          ZALOZENIE_NOWEGO_ZGLOSZENIA,
          { type: 'założenie', description: 'P-18 (18.11): KOC nie pojawia się w wynikach. KOC Y2D10000 (TS_04).' },
        ],
      },
      async ({ dashboardPage }) => {
        // Arrange
        const formularz = await dashboardPage.otworzNoweZgloszenie(RodzajZgloszenia.Zmiana);

        // Act
        const opcje = await formularz.wyszukajJednostke(dane.tc76.mpkKoc);

        // Assert
        await expect(formularz.brakWynikowWyszukiwania).toHaveText(dane.komunikatBrakuWynikow);
        await expect(opcje).toHaveCount(0);
        await expect(formularz.linkWyboruPol).toHaveCount(0);
      },
    );

    test(
      'TC-77 Wysłanie zgłoszenia zmiany bez zaznaczonego pola',
      {
        tag: ['@TC-77', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e],
        annotation: [ZALOZENIE_DANYCH, { type: 'założenie', description: 'P-15 / P-18: treść komunikatu z dev.' }],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const formularz = await otworzFormularzZmianyJt(dashboardPage);
        await formularz.kalendarz.ustaw(dataZaDni(dane.dniDoZmiany));
        await formularz.uzasadnienie.fill(zbudujDaneZgloszenia('TC-77').uzasadnienie);
        void zgloszeniaDoWycofania;

        // Act
        await formularz.sprobujWyslac();

        // Assert
        await expect(formularz.komunikatWalidacji(dane.komunikatBrakuZmian)).toBeVisible();
        await expect(formularz.page).toHaveURL(/RequestId=0/);
      },
    );

    for (const [tc, pole, limit, priorytet, regresja] of [
      ['TC-78', PoleZmiany.NazwaDluga, dane.tc78.limit, TAGI.priorytet.wysoki, true],
      ['TC-79', PoleZmiany.NazwaKrotka, dane.tc79.limit, TAGI.priorytet.wysoki, true],
    ] as const) {
      test(
        `${tc} ${pole.split(' (')[0]} – limit ${limit} znaków`,
        {
          tag: [
            `@${tc}`,
            priorytet,
            TAGI.rodzaj.negatywny,
            TAGI.warstwa.e2e,
            ...(regresja ? [TAGI.kwalifikacja.regresja] : []),
          ],
          annotation: [
            ZALOZENIE_DANYCH,
            {
              type: 'założenie',
              description:
                'Tooltip z regułą pola = etykieta pola z limitem („… (do N znaków)”) – osobnej ikony podpowiedzi przy polu nie ma (dev 20.11.2026).',
            },
          ],
        },
        async ({ dashboardPage }) => {
          // Arrange
          const formularz = await otworzFormularzZmianyJt(dashboardPage);
          const wpisywanyTekst = 'X'.repeat(limit + 1);

          // Act
          const nowaWartosc = await formularz.wpisz(pole, wpisywanyTekst);

          // Assert
          await expect(nowaWartosc).toHaveValue(wpisywanyTekst.slice(0, limit));
          await expect(formularz.page.getByRole('main').getByText(pole, { exact: true })).toBeVisible();
        },
      );
    }

    test(
      'TC-80 Cudzysłów w nazwie jest niedozwolony',
      {
        tag: ['@TC-80', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, '@KO-19.5'],
        annotation: [
          ZALOZENIE_DANYCH,
          {
            type: 'założenie',
            description: 'Blokada przy wysyłce; treść komunikatu nieustalona (P-18) – szukany fragment „cudzysłów”.',
          },
          {
            type: 'defekt',
            description:
              'Dev 20.11 i 25.11.2026 (MCP): nazwa pełna z cudzysłowem jest przyjmowana, zgłoszenie zostaje zarejestrowane (fixture je wycofuje). Test celowo czerwony do czasu poprawki.',
          },
        ],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const zgloszenie = zbudujDaneZgloszenia('TC-80');
        const formularz = await otworzFormularzZmianyJt(dashboardPage);
        await formularz.zmien(PoleZmiany.NazwaPelna, `${dane.tc80.nazwaZCudzyslowem} ${zgloszenie.znacznik}`);
        await formularz.kalendarz.ustaw(dataZaDni(dane.dniDoZmiany));
        await formularz.uzasadnienie.fill(zgloszenie.uzasadnienie);
        // Gdy walidacja nie zadziała, fixture wycofa zgłoszenie otwarte na końcu testu.
        void zgloszeniaDoWycofania;

        // Act
        await formularz.sprobujWyslac();

        // Assert
        await expect(formularz.komunikatZFragmentem(dane.tc80.komunikatCudzyslowu)).toBeVisible();
        await expect(formularz.page).toHaveURL(/RequestId=0/);
      },
    );

    test(
      'TC-81 Polskie znaki i znaki specjalne w nazwie są dozwolone',
      {
        tag: ['@TC-81', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: [
          ZALOZENIE_DANYCH,
          {
            type: 'założenie',
            description: 'Do nazwy z przypadku dopisany znacznik daty i godziny (brak duplikatów).',
          },
        ],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const zgloszenie = zbudujDaneZgloszenia('TC-81');
        const nowaNazwa = `${dane.tc81.nazwaZeZnakamiSpecjalnymi} ${zgloszenie.znacznik}`;
        const formularz = await otworzFormularzZmianyJt(dashboardPage);
        await formularz.zmien(PoleZmiany.NazwaPelna, nowaNazwa);
        await formularz.kalendarz.ustaw(dataZaDni(dane.dniDoZmiany));

        // Act
        const podglad = await formularz.wyslij(zgloszenie.uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await expect(podglad.wierszZmiany(dane.poleWPodgladzie.nazwaPelna, nowaNazwa)).toBeVisible();
      },
    );

    test(
      'TC-82 Data obowiązywania zmiany w przeszłości',
      {
        tag: ['@TC-82', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          ZALOZENIE_DANYCH,
          {
            type: 'defekt',
            description:
              'Dev 20.11 i 25.11.2026 (MCP): kalendarz „Zmiana obowiązuje od*” przyjmuje wczorajszą datę (dzień bez `flatpickr-disabled`, mimo opisu pola „od dziś w przyszłość”) (jak TS_16 / TC-111), a [FIG] – od dziś w przyszłość. Test celowo czerwony do czasu poprawki.',
          },
        ],
      },
      async ({ dashboardPage }) => {
        // Arrange
        const wczoraj = dataZaDni(-1);
        const formularz = await otworzFormularzZmianyJt(dashboardPage);

        // Act
        await formularz.kalendarz.kliknijDzien(wczoraj);

        // Assert
        await expect(formularz.kalendarz.pole).not.toHaveValue(dataEwi(wczoraj));
      },
    );

    test(
      'TC-83 Data obowiązywania zmiany równa dzisiejszej',
      { tag: ['@TC-83', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e], annotation: ZALOZENIE_DANYCH },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const dzis = dataZaDni(0);
        const zgloszenie = zbudujDaneZgloszenia('TC-83');
        const formularz = await otworzFormularzZmianyJt(dashboardPage);
        await formularz.zmien(PoleZmiany.NazwaKrotka, zgloszenie.nazwaKrotka);
        await formularz.kalendarz.ustaw(dzis);

        // Act
        const podglad = await formularz.wyslij(zgloszenie.uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());

        // Assert
        await podglad.expectLoaded();
        await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
        await expect(podglad.daneZgloszenia).toContainText(new RegExp(`Zmiana obowiązuje od\\s*${dataEwi(dzis)}`));
      },
    );

    test(
      'TC-84 Brak uzasadnienia zgłoszenia zmiany',
      {
        tag: ['@TC-84', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: ZALOZENIE_DANYCH,
      },
      async ({ dashboardPage }) => {
        // Arrange
        const formularz = await otworzFormularzZmianyJt(dashboardPage);
        await formularz.zmien(PoleZmiany.NazwaKrotka, zbudujDaneZgloszenia('TC-84').nazwaKrotka);
        await formularz.kalendarz.ustaw(dataZaDni(dane.dniDoZmiany));

        // Act
        await formularz.sprobujWyslac();

        // Assert
        await expect(formularz.komunikatWalidacji(dane.komunikatBrakuUzasadnienia)).toBeVisible();
        await expect(formularz.page).toHaveURL(/RequestId=0/);
      },
    );

    for (const kod of dane.tc85.kodyNiezgodneZMaska) {
      test(
        `TC-85 Kod pocztowy niezgodny z formatem 00-000 – „${kod}”`,
        {
          tag: ['@TC-85', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e],
          annotation: [
            ZALOZENIE_DANYCH,
            {
              type: 'założenie',
              description:
                'Decyzja 30.11.2026: pole przyjmuje dowolny wpis (np. „05869”) – maska nie blokuje wpisywania. Przy wysyłce system prosi o poprawę na format 00-000 (pod polem „Podaj kod pocztowy w formacie 00-000.” albo toast „Kod pocztowy musi mieć format 00-000.”) i nie przepuszcza formularza.',
            },
          ],
        },
        async ({ dashboardPage, zgloszeniaDoWycofania }) => {
          // Arrange
          const zgloszenie = zbudujDaneZgloszenia('TC-85');
          const formularz = await otworzFormularzZmianyJt(dashboardPage);
          await formularz.kalendarz.ustaw(dataZaDni(dane.dniDoZmiany));
          await formularz.uzasadnienie.fill(zgloszenie.uzasadnienie);
          const nowyKod = await formularz.wpisz(PoleZmiany.KodPocztowy, kod);
          void zgloszeniaDoWycofania;

          // Act
          await formularz.sprobujWyslac();

          // Assert
          await expect(nowyKod, 'wpis bez maski pozostaje w polu do poprawy').toHaveValue(kod);
          await expect(formularz.komunikatJedenZ(dane.komunikatyKoduPocztowego)).toBeVisible();
          await expect(formularz.page).toHaveURL(/RequestId=0/);
        },
      );
    }

    test(
      'TC-86 Załącznik w dozwolonym formacie',
      {
        tag: ['@TC-86', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: [
          ZALOZENIE_DANYCH,
          { type: 'założenie', description: 'K-14 / P-19: limit z formularza – maks. 5 plików po 10 MB.' },
        ],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const zgloszenie = zbudujDaneZgloszenia('TC-86');
        const formularz = await otworzFormularzZmianyJt(dashboardPage);
        await formularz.zmien(PoleZmiany.NazwaKrotka, zgloszenie.nazwaKrotka);
        await formularz.kalendarz.ustaw(dataZaDni(dane.dniDoZmiany));
        await formularz.dodajZalacznik(path.join(KATALOG_PLIKOW, dane.tc86.plik));
        await expect(formularz.zalacznik(dane.tc86.plik)).toBeVisible();

        // Act
        const podglad = await formularz.wyslij(zgloszenie.uzasadnienie);
        zgloszeniaDoWycofania.push(podglad.adres());

        // Assert
        await expect(podglad.daneZgloszenia.getByText(dane.tc86.plik, { exact: true })).toBeVisible();
        await expect(podglad.linkPobierzZalacznik).toBeVisible();
      },
    );

    test(
      'TC-87 Załącznik w niedozwolonym formacie',
      {
        tag: ['@TC-87', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e],
        annotation: [
          ZALOZENIE_DANYCH,
          {
            type: 'założenie',
            description:
              'Decyzja 30.11.2026: plik w niedozwolonym formacie można załadować (pojawia się na liście załączników), ale przy próbie wysyłki system pokazuje komunikat „Dozwolone są tylko pliki PDF, Word, Excel, PNG, JPEG i TIF.” (toast, dev 25.11.2026, P-18) i nie wysyła formularza. Formularz ma poprawną zmianę, datę i uzasadnienie – jedyną przyczyną blokady jest format pliku.',
          },
        ],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const zgloszenie = zbudujDaneZgloszenia('TC-87');
        const formularz = await otworzFormularzZmianyJt(dashboardPage);
        await formularz.zmien(PoleZmiany.NazwaKrotka, zgloszenie.nazwaKrotka);
        await formularz.kalendarz.ustaw(dataZaDni(dane.dniDoZmiany));
        await formularz.uzasadnienie.fill(zgloszenie.uzasadnienie);
        await formularz.dodajZalacznik(path.join(KATALOG_PLIKOW, dane.tc87.plik));
        await expect(
          formularz.zalacznik(dane.tc87.plik),
          'plik w niedozwolonym formacie można załadować',
        ).toBeVisible();
        // Gdy walidacja nie zadziała, fixture wycofa zgłoszenie otwarte na końcu testu.
        void zgloszeniaDoWycofania;

        // Act
        await formularz.sprobujWyslac();

        // Assert
        await expect(formularz.komunikatJedenZ([dane.tc87.komunikatFormatu])).toBeVisible();
        await expect(formularz.page, 'formularz z niedozwolonym plikiem nie zostaje wysłany').toHaveURL(/RequestId=0/);
        await expect(formularz.zalacznik(dane.tc87.plik)).toBeVisible();
      },
    );

    test(
      'TC-88 Anulowanie wypełnionego zgłoszenia zmiany',
      { tag: ['@TC-88', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e], annotation: ZALOZENIE_DANYCH },
      async ({ dashboardPage }) => {
        // Arrange
        const zgloszenie = zbudujDaneZgloszenia('TC-88');
        const formularz = await otworzFormularzZmianyJt(dashboardPage);
        await formularz.zmien(PoleZmiany.NazwaDluga, zgloszenie.nazwaDluga);
        await formularz.anuluj();

        // Act
        await formularz.potwierdzAnulowanie();

        // Assert
        await expect(formularz.page).not.toHaveURL(/RequestId=[1-9]/);
        await dashboardPage.goto();
        await dashboardPage.poWczytaniuKolejek();
        await expect(dashboardPage.wierszMojegoZgloszenia(zgloszenie.nazwaDluga)).toHaveCount(0);
      },
    );

    test(
      'TC-89 Powrót do formularza z okna anulowania',
      { tag: ['@TC-89', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e], annotation: ZALOZENIE_DANYCH },
      async ({ dashboardPage }) => {
        // Arrange
        const zgloszenie = zbudujDaneZgloszenia('TC-89');
        const formularz = await otworzFormularzZmianyJt(dashboardPage);
        await formularz.zmien(PoleZmiany.NazwaDluga, zgloszenie.nazwaDluga);
        await formularz.uzasadnienie.fill(zgloszenie.uzasadnienie);
        await formularz.anuluj();

        // Act
        await formularz.wrocDoFormularza();

        // Assert
        await expect(formularz.nowaWartosc(PoleZmiany.NazwaDluga)).toHaveValue(zgloszenie.nazwaDluga);
        await expect(formularz.uzasadnienie).toHaveValue(zgloszenie.uzasadnienie);
        await expect(formularz.przyciskWyslij).toBeEnabled();
      },
    );
  },
);

import { dataPl } from '../../src/components/kalendarz.component';
import { dataZaDni } from '../../src/data/builders/zgloszenie.builder';
import * as ts22Dane from '../../src/data/json/ts22-akceptacja-i-realizacja.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs22 } from '../../src/data/types/zgloszenia.types';
import { expect, test } from '../../src/fixtures';
import { przejmij, zlozLikwidacje, zlozZmiane } from '../../src/flows/obieg-zgloszenia.flow';
import { KafelekJednostek, KafelekZgloszen, KolumnaKolejki } from '../../src/pages/dashboard.page';
import { EtykietaPola, KolumnaHistorii } from '../../src/pages/karta-jednostki.page';
import { StatusZgloszenia } from '../../src/pages/podglad-zgloszenia.page';
import { escapujRegex } from '../../src/utils/wzorce';

const dane: DaneTs22 = ts22Dane;

// Akceptuje i realizuje Administrator; zgłoszenia składa Użytkownik podstawowy w osobnym kontekście.
test.use({ rola: Rola.Administrator });

// Testy po kolei: zgłoszenia blokują jednostki, a liczniki kafelków zmieniają się z każdym zgłoszeniem.
test.describe.configure({ mode: 'default', timeout: 240_000 });

const ZALOZENIE_DANYCH = {
  type: 'założenie',
  description:
    'Zgłoszenie składa Użytkownik podstawowy dla pierwszej aktywnej JT bez otwartego zgłoszenia (nazwa długa z datą i godziną). Zaakceptowane, niezrealizowane zgłoszenie fixture `zgloszeniaDoZamkniecia` realizuje po teście (inaczej blokowałoby jednostkę) – jednostka dostaje nazwę z testu.',
};

const ZAPIS_KONCZY_ZGLOSZENIE =
  'Dev 18.11 i 23.11.2026: „Zapisz zmiany w jednostce” od razu kończy zgłoszenie („Zaakceptowane → Zakończone”) – brak przycisku „Zakończ” i okna „Zakończyć zgłoszenie?” z [FIG]. Do decyzji analityka (K-12).';

const ZAPIS_KONCZY = { type: 'założenie', description: ZAPIS_KONCZY_ZGLOSZENIE };

const ROK = new Date().getFullYear();

test.describe(
  'TS_22 – Akceptacja zgłoszenia i realizacja zmiany lub likwidacji',
  { tag: ['@TS_22', '@BR-ZGL-03', '@BR-PAR-02', '@BR-PAR-03', '@BR-KAT-02', '@KO-14', '@KO-15', '@KO-18'] },
  () => {
    test(
      'TC-151 Akceptacja zgłoszenia zmiany',
      {
        tag: [
          '@TC-151',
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
              'Okno „Zaakceptować zgłoszenie?” → „Zaakceptuj i przejdź do zmiany danych” (dev 23.11.2026). Kafelek „Czeka na SAP” filtruje kolejkę – zgłoszenie szukane w niej po nazwie.',
          },
          {
            type: 'do analizy',
            description:
              'Informacja „zmiana zostanie wprowadzona w kolejnym kroku” jest na dev w oknie akceptacji jako treść maila do zgłaszającego – na podglądzie zgłaszającego niezweryfikowana. Asercja miękka (`expect.soft`).',
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const { adres, nazwaDluga } = await zlozZmiane(
          uzytkownik,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-151',
          dane.dniDoZmianyBiezacej,
        );
        const podglad = await przejmij(dashboardPage, adres);

        // Act
        await podglad.zaakceptuj();

        // Assert
        const zaakceptowane = await dashboardPage.otworzZgloszenie(adres);
        await expect(zaakceptowane.status(StatusZgloszenia.Zaakceptowane)).toBeVisible();

        await dashboardPage.goto();
        await dashboardPage.poWczytaniuKolejek();
        await dashboardPage.pokazZgloszenia(KafelekZgloszen.CzekaNaSap);
        await dashboardPage.wyszukajWKolejce(nazwaDluga);
        const wiersz = dashboardPage.wierszKolejki(nazwaDluga);
        await expect(wiersz).toHaveCount(1);
        await expect(dashboardPage.komorkaKolejki(wiersz, KolumnaKolejki.Status)).toHaveText(
          StatusZgloszenia.Zaakceptowane,
        );

        const widokZglaszajacego = await uzytkownik.otworzZgloszenie(adres);
        await expect(widokZglaszajacego.status(StatusZgloszenia.Zaakceptowane)).toBeVisible();
        await expect
          .soft(widokZglaszajacego.daneZgloszenia)
          .toContainText(new RegExp(dane.wzorzecInformacjiKolejnyKrok, 'i'));
      },
    );

    test(
      'TC-152 Brak zwrotu i odrzucenia po akceptacji',
      {
        tag: ['@TC-152', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          ZALOZENIE_DANYCH,
          {
            type: 'założenie',
            description: `Realizacja dostępna jako „Przejdź do zmiany danych”. ${ZAPIS_KONCZY_ZGLOSZENIE}`,
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const { adres } = await zlozZmiane(
          uzytkownik,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-152',
          dane.dniDoZmianyBiezacej,
        );
        await (await przejmij(dashboardPage, adres)).zaakceptuj();

        // Act
        const podglad = await dashboardPage.otworzZgloszenie(adres);

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zaakceptowane)).toBeVisible();
        await expect(podglad.przyciskPrzejdzDoZmianyDanych).toBeVisible();
        await expect(podglad.przyciskZwrocDoPoprawy).toHaveCount(0);
        await expect(podglad.przyciskOdrzuc).toHaveCount(0);
      },
    );

    test(
      'TC-153 Brak wycofania po akceptacji',
      {
        tag: ['@TC-153', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: ZALOZENIE_DANYCH,
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const { adres } = await zlozZmiane(
          uzytkownik,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-153',
          dane.dniDoZmianyBiezacej,
        );
        await (await przejmij(dashboardPage, adres)).zaakceptuj();

        // Act
        const podglad = await uzytkownik.otworzZgloszenie(adres);

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zaakceptowane)).toBeVisible();
        await expect(podglad.przyciskWycofaj).toHaveCount(0);
        await expect(podglad.przyciskPopraw).toHaveCount(0);
      },
    );

    test(
      'TC-154 Realizacja zmiany z datą bieżącą',
      {
        tag: [
          '@TC-154',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.smoke,
          TAGI.kwalifikacja.regresja,
        ],
        annotation: [
          ZALOZENIE_DANYCH,
          ZAPIS_KONCZY,
          {
            type: 'założenie',
            description:
              'Wpis historii zmian jednostki (dev 23.11.2026): „Zmiana danych”, data obowiązywania, podstawa = numer „ZG/<rok>/<RequestId 4 cyfry>”, „Wprowadził(a)” = login administratora. Historia od najnowszego wpisu (P-07).',
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const { adres, mpk, nazwaDluga } = await zlozZmiane(
          uzytkownik,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-154',
          dane.dniDoZmianyBiezacej,
        );
        const loginAdministratora = await dashboardPage.zalogowanyLogin();
        const zmianaDanych = await (await przejmij(dashboardPage, adres)).zaakceptuj();

        // Act
        const zakonczone = await zmianaDanych.zapiszZmianyWJednostce();

        // Assert
        await expect(zakonczone.status(StatusZgloszenia.Zakonczone)).toBeVisible();
        const numer = zakonczone.numer(ROK);
        const karta = await (await dashboardPage.otworzRejestrJednostek()).otworzKarteJednostki(mpk);
        await expect(karta.pole(EtykietaPola.NazwaDluga)).toHaveText(nazwaDluga);
        await expect(karta.kolumnaHistorii(KolumnaHistorii.Podstawa).first()).toHaveText(numer);
        await expect(karta.kolumnaHistorii(KolumnaHistorii.RodzajZmiany).first()).toHaveText(dane.rodzajZmianyDanych);
        await expect(karta.kolumnaHistorii(KolumnaHistorii.DataObowiazywania).first()).toHaveText(
          dataPl(dataZaDni(dane.dniDoZmianyBiezacej)),
        );
        await expect(karta.kolumnaHistorii(KolumnaHistorii.DataZmiany).first()).toHaveText(
          new RegExp(`^${escapujRegex(dataPl(dataZaDni(0)))}, \\d{2}:\\d{2}$`),
        );
        await expect(karta.kolumnaHistorii(KolumnaHistorii.Wprowadzil).first()).toHaveText(loginAdministratora);
      },
    );

    test(
      'TC-155 Realizacja zmiany z datą przyszłą',
      {
        tag: ['@TC-155', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          ZALOZENIE_DANYCH,
          ZAPIS_KONCZY,
          {
            type: 'do analizy',
            description:
              'Niezweryfikowane na dev (23.11.2026): status jednostki „Zmiana zaplanowana”, informacja „zmiana od [data]” na karcie i licznik kafelka „Zmiany z datą przyszłą”. Zgłoszenie „Zakończone” po zapisie (P-29). Poufność zmiany przed datą – TS_37 (BR-BEZ-01). Licznik kafelka jest wspólny – równoległe zmiany innych osób zmienią wynik.',
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const { adres, mpk } = await zlozZmiane(
          uzytkownik,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-155',
          dane.dniDoZmianyPrzyszlej,
        );
        const kartaPrzed = await (await dashboardPage.otworzRejestrJednostek()).otworzKarteJednostki(mpk);
        const nazwaDlugaPrzed = (await kartaPrzed.pole(EtykietaPola.NazwaDluga).innerText()).trim();
        await dashboardPage.goto();
        const licznikPrzed = await dashboardPage.licznikKafelka(KafelekJednostek.ZmianyZDataPrzyszla);
        const zmianaDanych = await (await przejmij(dashboardPage, adres)).zaakceptuj();

        // Act
        await zmianaDanych.zapiszZmianyWJednostce();

        // Assert
        const karta = await (await dashboardPage.otworzRejestrJednostek()).otworzKarteJednostki(mpk);
        await expect(karta.pole(EtykietaPola.NazwaDluga)).toHaveText(nazwaDlugaPrzed);
        await expect(karta.znacznikiNaglowka.filter({ hasText: dane.statusJednostkiZmianaZaplanowana })).toHaveCount(1);
        await expect(karta.page.getByRole('main')).toContainText(
          new RegExp(
            `${escapujRegex(dane.fragmentInformacjiZmianyOd)}\\s*${escapujRegex(dataPl(dataZaDni(dane.dniDoZmianyPrzyszlej)))}`,
            'i',
          ),
        );
        await dashboardPage.goto();
        await expect
          .poll(() => dashboardPage.licznikKafelka(KafelekJednostek.ZmianyZDataPrzyszla))
          .toBe(licznikPrzed + 1);
      },
    );

    test(
      'TC-156 Zmiana z datą przyszłą wchodzi w życie',
      { tag: ['@TC-156', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e] },
      async ({ dashboardRoli }) => {
        test.fixme(
          true,
          'P-29: wymaga zmiany daty systemowej dev lub oczekiwania do dnia D – poza zasięgiem testu e2e.',
        );

        // Arrange
        // TODO [ZAŁOŻENIE]: jednostka ze zmianą zaplanowaną na dziś (dane przygotowane dzień wcześniej, np. TC-155).
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const rejestr = await uzytkownik.otworzRejestrJednostek();

        // Act
        const karta = await rejestr.otworzKarte(0);

        // Assert
        await expect(karta.znacznikiNaglowka.filter({ hasText: dane.statusJednostkiAktywna })).toHaveCount(1);
        await expect(karta.page.getByRole('main')).not.toContainText(
          new RegExp(escapujRegex(dane.fragmentInformacjiZmianyOd), 'i'),
        );
      },
    );

    test(
      'TC-157 Realizacja zmiany pionu nie zmienia MPK',
      { tag: ['@TC-157', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardPage }) => {
        test.fixme(
          true,
          'Dev 23.11.2026: formularz zmiany JT nie ma pola pionu („Wybierz co zmieniasz”: nazwy i adres) – nie da się złożyć zgłoszenia zmiany pionu.',
        );

        // Arrange
        // TODO [ZAŁOŻENIE]: zgłoszenie zmiany pionu JT, akceptacja i realizacja – po udostępnieniu pola na formularzu.
        const rejestr = await dashboardPage.otworzRejestrJednostek();

        // Act
        const karta = await rejestr.otworzKarteBezOtwartegoZgloszenia(dane.filtryAktywnejJt);

        // Assert
        await expect(karta.pole(EtykietaPola.MpkGlowny)).not.toBeEmpty();
      },
    );

    test(
      'TC-158 Zmiana adresu KOC obejmuje jednostkę statystyczną',
      { tag: ['@TC-158', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardPage }) => {
        test.fixme(true, 'Brak konta „Zgłaszający KOC” na dev – zgłoszenia zmiany KOC zablokowane (jak TS_14).');

        // Arrange
        // TODO [ZAŁOŻENIE]: zgłoszenie zmiany adresu KOC (dashboardRoli – rola „Zgłaszający KOC”), akceptacja i realizacja.
        const rejestr = await dashboardPage.otworzRejestrJednostek();

        // Act
        const karta = await rejestr.otworzKarteBezOtwartegoZgloszenia({ typJednostki: 'KOC', status: 'Aktywna' });

        // Assert
        await expect(karta.pole(EtykietaPola.AdresSiedziby)).not.toBeEmpty();
      },
    );

    test(
      'TC-159 Realizacja likwidacji jednostki technicznej',
      {
        tag: [
          '@TC-159',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.smoke,
          TAGI.kwalifikacja.regresja,
        ],
        annotation: [
          ZALOZENIE_DANYCH,
          ZAPIS_KONCZY,
          {
            type: 'do analizy',
            description:
              'Ekran realizacji likwidacji niezweryfikowany na dev (nazwa przycisku „Zapisz likwidację” z przypadku, rodzaj wpisu historii zawiera „Likwidacja”). Data likwidacji = dziś, więc status „Zlikwidowana” od razu.',
          },
          {
            type: 'uwaga',
            description: 'Test nieodwracalnie likwiduje aktywną JT (i jej jednostkę statystyczną) na dev.',
          },
        ],
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const { adres, jednostka } = await zlozLikwidacje(
          uzytkownik,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-159',
          dane.dniDoLikwidacji,
        );
        const realizacja = await (await przejmij(dashboardPage, adres)).zaakceptuj();

        // Act
        const zakonczone = await realizacja.zapiszZmianyWJednostce();

        // Assert
        await expect(zakonczone.status(StatusZgloszenia.Zakonczone)).toBeVisible();
        const rejestr = await dashboardPage.otworzRejestrJednostek();
        const karta = await rejestr.otworzKarteJednostki(jednostka.mpk);
        await expect(karta.znacznikiNaglowka.filter({ hasText: dane.statusJednostkiZlikwidowana })).toHaveCount(1);
        await expect(karta.kolumnaHistorii(KolumnaHistorii.RodzajZmiany).first()).toContainText(
          dane.fragmentRodzajuLikwidacji,
        );
        await expect(karta.kolumnaHistorii(KolumnaHistorii.Podstawa).first()).toHaveText(zakonczone.numer(ROK));
        await karta.wrocDoWynikow();
        const kartaStatystycznej = await rejestr.otworzKarteJednostki(jednostka.mpkStatystyczny);
        await expect(
          kartaStatystycznej.znacznikiNaglowka.filter({ hasText: dane.statusJednostkiZlikwidowana }),
        ).toHaveCount(1);
      },
    );

    test(
      'TC-160 Zlikwidowana jednostka jest widoczna w wyszukiwaniu',
      {
        tag: ['@TC-160', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@BR-KAT-01'],
        annotation: {
          type: 'założenie',
          description:
            'Jednostka zlikwidowana wcześniej na dev (pierwsza JT z filtrem „Zlikwidowana”) – bez likwidowania kolejnej (TC-159 robi to nieodwracalnie).',
        },
      },
      async ({ dashboardRoli }) => {
        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const rejestr = await uzytkownik.otworzRejestrJednostek();
        await rejestr.filtry.ustaw(dane.filtryZlikwidowanejJt);
        const kartaWzorcowa = await rejestr.otworzKarte(0);
        const mpk = (await kartaWzorcowa.pole(EtykietaPola.MpkGlowny).innerText()).trim();
        await kartaWzorcowa.wrocDoWynikow();

        // Act
        const wiersz = await rejestr.wyszukajJednostke(mpk);

        // Assert
        await expect(wiersz).toContainText(dane.statusJednostkiZlikwidowana);
        const karta = await rejestr.otworzKarte(wiersz);
        await expect(karta.znacznikiNaglowka.filter({ hasText: dane.statusJednostkiZlikwidowana })).toHaveCount(1);
        await expect(karta.przyciskZglosZmiane).toHaveCount(0);
        await expect(karta.przyciskZglosLikwidacje).toHaveCount(0);
      },
    );

    test(
      'TC-161 Anulowanie okna „Zakończyć zgłoszenie?”',
      { tag: ['@TC-161', TAGI.priorytet.niski, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e] },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        test.fixme(true, ZAPIS_KONCZY_ZGLOSZENIE);

        // Arrange
        // TODO [ZAŁOŻENIE]: okno „Zakończyć zgłoszenie?” po zapisie realizacji – po decyzji K-12.
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const { adres } = await zlozZmiane(
          uzytkownik,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-161',
          dane.dniDoZmianyBiezacej,
        );
        await (await przejmij(dashboardPage, adres)).zaakceptuj();

        // Act
        const podglad = await dashboardPage.otworzZgloszenie(adres);

        // Assert
        await expect(podglad.status(StatusZgloszenia.Zaakceptowane)).toBeVisible();
      },
    );

    test(
      'TC-162 Zapis realizacji bez zakończenia nie zmienia statusu',
      { tag: ['@TC-162', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e] },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
        test.fixme(
          true,
          `${ZAPIS_KONCZY_ZGLOSZENIE} Oczekiwany wynik [FIG] („zapisanie nie zmienia statusu”) jest sprzeczny z dev.`,
        );

        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const { adres } = await zlozZmiane(
          uzytkownik,
          dane.filtryAktywnejJt,
          zgloszeniaDoZamkniecia,
          'TC-162',
          dane.dniDoZmianyBiezacej,
        );
        const zmianaDanych = await (await przejmij(dashboardPage, adres)).zaakceptuj();

        // Act
        await zmianaDanych.przyciskZapiszZmiany.click();

        // Assert
        const podglad = await dashboardPage.otworzZgloszenie(adres);
        await expect(podglad.status(StatusZgloszenia.Zaakceptowane)).toBeVisible();
      },
    );
  },
);

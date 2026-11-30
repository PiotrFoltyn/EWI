import * as path from 'node:path';
import { OdpowiedzJednostekWewnetrznych } from '../../src/components/jednostki-wewnetrzne.component';
import { DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION } from '../../src/data/blokady';
import { zbudujDaneUtworzenia } from '../../src/data/builders/zgloszenie.builder';
import * as ts51Dane from '../../src/data/json/ts51-zgodnosc-formularzy.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs51 } from '../../src/data/types/pola.types';
import { expect, test } from '../../src/fixtures';
import { EtykietaPola } from '../../src/pages/karta-jednostki.page';
import { PoleZmiany, RodzajZgloszenia, ZgloszeniePage } from '../../src/pages/zgloszenie.page';
import { escapujRegex } from '../../src/utils/wzorce';

const dane: DaneTs51 = ts51Dane;

// Administrator – scenariusz nie sprawdza uprawnień (zasada: domyślnie konto Administratora, P-38).
test.use({ rola: Rola.Administrator });

test.describe.configure({ timeout: 180_000 });

const KATALOG_PLIKOW = path.join(__dirname, '../../src/data/pliki');

const DEFEKT_DATY_UTWORZENIA_W_ZMIANIE =
  'Defekt: formularz zmiany nie pozwala zmienić „Data utworzenia” (plik pól – pozwala), dev 25.11.2026. Po poprawce usuń fixme.';

const ZALOZENIE_PROCESU = {
  type: 'założenie',
  description:
    'P-70 (20.11): zgłoszenie zaczyna „+ Nowe zgłoszenie” i wybór rodzaju. Dev 23.11.2026: opcje „Utworzenie” / „Zmiana” / „Likwidacja” (w przypadkach „Dodanie”), typ JT podstawiony z formularza; KOC / SJO / Pion – kafelki „Nowe zgłoszenie – <typ>” ([ZAŁOŻENIE]; Administrator ich nie ma – defekt P-38).',
};

test.describe(
  'TS_51 – Zgodność formularzy zgłoszeń z plikiem pól',
  {
    tag: ['@TS_51', '@BR-ZGL-02', '@BR-PAR-02', '@BR-PAR-04', '@KO-1.2', '@KO-1.3', '@PO-10'],
    annotation: ZALOZENIE_PROCESU,
  },
  () => {
    test(
      'TC-361 Pola formularza dodania JT',
      {
        tag: ['@TC-361', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          {
            type: 'do analizy',
            description:
              'Dev 25.11.2026: „Pion” bez „*” (wcześniej „Pion*”), domyślnie „Poza pionem” – zawsze ma wartość; do potwierdzenia, czy to zamierzone (plik pól – wymagane). Test przyjmuje stan z dev.',
          },
          {
            type: 'założenie',
            description:
              '„Data utworzenia” pominięta – pole zablokowane (zawsze dziś, bez „*”) to defekt P-39 sprawdzany w TS_28 / TC-359, TC-360.',
          },
        ],
      },
      async ({ dashboardPage }) => {
        // Arrange
        // Formularz otwierany w Act.

        // Act
        const formularz = await dashboardPage.otworzFormularzUtworzeniaJt();

        // Assert
        // „*” wymagalności generuje CSS – jest w nazwie dostępności pola, nie w tekście etykiety (dev 25.11.2026).
        const main = formularz.page.getByRole('main');
        const pole = (nazwa: string) =>
          main
            .getByRole('textbox', { name: nazwa, exact: true })
            .or(main.getByRole('combobox', { name: nazwa, exact: true }))
            .or(main.getByText(nazwa, { exact: true }))
            .first();
        for (const nazwa of [...dane.polaDodaniaJtWymagane, ...dane.polaDodaniaJtNiewymagane]) {
          await expect(pole(nazwa), `pole „${nazwa}”`).toBeVisible();
        }
        for (const nazwa of dane.polaDodaniaJtNiewymagane) {
          await expect(main.getByRole('textbox', { name: `${nazwa}*` }), `„${nazwa}” bez „*”`).toHaveCount(0);
          await expect(main.getByRole('combobox', { name: `${nazwa}*` }), `„${nazwa}” bez „*”`).toHaveCount(0);
        }
        await expect(formularz.typJednostki.getByRole('option', { name: dane.typJt, selected: true })).toHaveCount(1);
        await expect(formularz.region).toHaveValue(dane.regionJt);
      },
    );

    test(
      'TC-362 Pola formularza dodania KOC',
      { tag: ['@TC-362', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardRoli }) => {
        test.fixme(true, DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION);

        // Arrange
        const zglaszajacy = await dashboardRoli(Rola.Administrator);
        const formularz = await zglaszajacy.otworzFormularzUtworzeniaTypu(dane.typKoc.kafelek);

        // Act
        await formularz.jednostkiWewnetrzne.odpowiedz(OdpowiedzJednostekWewnetrznych.Tak);

        // Assert
        await expect(formularz.typJednostki.getByRole('option', { selected: true })).toHaveText(dane.typKoc.typ);
        await expect(formularz.ewidencjaKosztowTak).toHaveCount(0);
        for (const pytanie of dane.pytaniaJednostkiWewnetrznej) {
          await expect(
            formularz.page
              .getByRole('main')
              .getByText(new RegExp(escapujRegex(pytanie)))
              .first(),
          ).toBeVisible();
        }
      },
    );

    for (const { id, nazwa, typ, priorytet, regresja, polaStruktury } of [
      {
        id: 'TC-363',
        nazwa: 'Pola formularza dodania SJO',
        typ: dane.typSjo,
        priorytet: TAGI.priorytet.sredni,
        regresja: false,
        polaStruktury: 1,
      },
      {
        id: 'TC-364',
        nazwa: 'Pola formularza dodania Pionu',
        typ: dane.typPion,
        priorytet: TAGI.priorytet.wysoki,
        regresja: true,
        polaStruktury: 0,
      },
    ]) {
      test(
        `${id} ${nazwa}`,
        {
          tag: [
            `@${id}`,
            priorytet,
            TAGI.rodzaj.pozytywny,
            TAGI.warstwa.e2e,
            regresja ? TAGI.kwalifikacja.regresja : TAGI.warstwa.e2e,
          ],
          annotation: {
            type: 'założenie',
            description:
              'SJO: pola jak KOC (pytanie o jednostki wewnętrzne obecne). Pion: bez pola „Pion” i bez pytania (P-41).',
          },
        },
        async ({ dashboardRoli }) => {
          test.fixme(true, DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION);

          // Arrange
          const zglaszajacy = await dashboardRoli(Rola.Administrator);

          // Act
          const formularz = await zglaszajacy.otworzFormularzUtworzeniaTypu(typ.kafelek);

          // Assert
          await expect(formularz.typJednostki.getByRole('option', { selected: true })).toHaveText(typ.typ);
          await expect(formularz.pion).toHaveCount(polaStruktury);
          await expect(formularz.jednostkiWewnetrzne.pytanie).toHaveCount(polaStruktury);
          await expect(formularz.nazwaPelna).toBeVisible();
          await expect(formularz.obszar).toBeVisible();
        },
      );
    }

    test(
      'TC-365 Pola formularza zmiany danych',
      {
        tag: ['@TC-365', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          {
            type: 'założenie',
            description:
              'Administrator (P-38) nie zgłasza zmiany KOC/SJO/Pion (defekt) – lista pól sprawdzana na formularzu zmiany JT (ten sam formularz, plik pól ma wspólną kolumnę „Zmiana danych jednostki”). Formularz z karty („Zgłoś zmianę”, P-70 pkt 3), bez wysyłki.',
          },
          {
            type: 'defekt',
            description:
              'Dev 23.11 i 25.11.2026: „Wybierz co zmieniasz” nie zawiera „Data utworzenia” – plik pól (kolumna „Zmiana danych jednostki”) i TC-365 ją wymieniają. Test pominięty (fixme) do czasu poprawki.',
          },
        ],
      },
      async ({ dashboardPage }) => {
        test.fixme(true, DEFEKT_DATY_UTWORZENIA_W_ZMIANIE);

        // Arrange
        const karta = await (
          await dashboardPage.otworzRejestrJednostek()
        ).otworzKarteBezOtwartegoZgloszenia(dane.filtryAktywnejJt);

        // Act
        const formularz = await karta.zglosZmiane();

        // Assert
        const main = formularz.page.getByRole('main');
        for (const pole of dane.polaZmiany) {
          await expect(main.getByText(pole, { exact: true }).first(), `pole „${pole}”`).toBeVisible();
        }
        await expect(
          main.getByText(dane.poleZmianyDataUtworzenia, { exact: true }),
          'pole „Data utworzenia” do zmiany',
        ).not.toHaveCount(0);
        await formularz.zaznacz(PoleZmiany.NazwaDluga);
        await expect(formularz.obecnaWartosc(PoleZmiany.NazwaDluga)).toBeVisible();
        await expect(formularz.nowaWartosc(PoleZmiany.NazwaDluga)).toBeEditable();
        await expect(formularz.uzasadnienie).toBeVisible();
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-366 Zmiana daty utworzenia jednostki',
      { tag: ['@TC-366', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e] },
      () => {
        test.fixme(
          true,
          'Dev 23.11.2026: formularz zmiany nie ma pola „Data utworzenia” w „Wybierz co zmieniasz” (TC-365).',
        );
      },
    );

    test(
      'TC-367 Pola formularza likwidacji',
      {
        tag: ['@TC-367', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@P-61'],
        annotation: {
          type: 'założenie',
          description:
            'P-61 otwarte – przyjęta propozycja: uzasadnienie wymagane ([FIG]). Jednostka = pierwsza wolna aktywna JT (MPK z karty), bez wysyłki.',
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        const karta = await (
          await dashboardPage.otworzRejestrJednostek()
        ).otworzKarteBezOtwartegoZgloszenia(dane.filtryAktywnejJt);
        const mpk = (await karta.pole(EtykietaPola.MpkGlowny).innerText()).trim();
        const formularz = await dashboardPage.otworzNoweZgloszenie(RodzajZgloszenia.Likwidacja);

        // Act
        await formularz.wybierzJednostke(mpk);

        // Assert
        await expect(formularz.wybranaJednostka).toContainText(`MPK ${mpk}`);
        await expect(formularz.kalendarz.pole).toHaveAccessibleName('Data likwidacji*');
        await expect(formularz.uzasadnienie).toBeVisible();
        await expect(formularz.nazwaPelna).toHaveCount(0);
      },
    );

    test(
      'TC-368 Przedrostki adresu na liście',
      {
        tag: ['@TC-368', TAGI.priorytet.niski, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@P-68'],
        annotation: {
          type: 'uwaga',
          description:
            'Dev 23.11.2026: lista ma 5 wartości (al., brak, os., pl., ul.) – K-06 / P-68 otwarte; sprawdzane wartości z pliku pól.',
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        const formularz = await dashboardPage.otworzFormularzUtworzeniaJt();

        // Act
        const opcje = formularz.przedrostek.getByRole('option');

        // Assert
        for (const przedrostek of dane.przedrostkiZPlikuPol) {
          await expect(opcje.filter({ hasText: new RegExp(`^${escapujRegex(przedrostek)}$`) })).toHaveCount(1);
        }
        await expect(formularz.ulica).toBeEditable();
      },
    );

    test(
      'TC-369 Cel/podstawa – tylko załącznik bez tekstu',
      {
        tag: ['@TC-369', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, '@P-63'],
        annotation: [
          {
            type: 'uwaga',
            description:
              'Typ „Brzegowy”. P-63 otwarte – przyjęta propozycja: tekst wymagany, załącznik opcjonalny ([FIG]).',
          },
          {
            type: 'założenie',
            description:
              'Gdy aplikacja jednak wyśle zgłoszenie, fixture `zgloszeniaDoWycofania` wycofa je (podgląd w adresie).',
          },
        ],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        const { jednostka } = zbudujDaneUtworzenia('TC-369', dane.nowaJednostka);
        const formularz = await dashboardPage.otworzFormularzUtworzeniaJt();
        await formularz.wypelnijNowaJednostke(jednostka);
        await formularz.dodajZalacznik(path.join(KATALOG_PLIKOW, dane.plikZalacznika));
        await expect(formularz.zalacznik(dane.plikZalacznika)).toBeVisible();

        // Fixture `zgloszeniaDoWycofania` sprząta też zgłoszenie z bieżącego adresu, gdyby aplikacja je przyjęła.
        test.info().annotations.push({
          type: 'sprzątanie',
          description: `Zgłoszeń do wycofania przed próbą: ${zgloszeniaDoWycofania.length}.`,
        });

        // Act
        await formularz.sprobujWyslac();

        // Assert
        await expect(formularz.komunikatWalidacji(dane.komunikatBrakuUzasadnienia)).toBeVisible();
        await expect(formularz.page).not.toHaveURL(/RequestId=[1-9]/);
      },
    );

    test(
      'TC-370 Nazwa długa 41 znaków przy dodaniu KOC',
      { tag: ['@TC-370', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, '@BR-PAR-04'] },
      async ({ dashboardRoli }) => {
        test.fixme(true, DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION);

        // Arrange
        expect(dane.nazwaDluga41Znakow).toHaveLength(dane.limitNazwyDlugiej + 1);
        const zglaszajacy = await dashboardRoli(Rola.Administrator);
        const formularz = await zglaszajacy.otworzFormularzUtworzeniaTypu(dane.typKoc.kafelek);

        // Act
        await formularz.nazwaDluga.pressSequentially(dane.nazwaDluga41Znakow);

        // Assert
        await expect(formularz.nazwaDluga).toHaveValue(dane.nazwaDluga41Znakow.slice(0, dane.limitNazwyDlugiej));
      },
    );

    test(
      'TC-400 Formularz zmienia się w zależności od rodzaju zgłoszenia',
      {
        tag: [
          '@TC-400',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.pozytywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.smoke,
          TAGI.kwalifikacja.regresja,
        ],
        annotation: {
          type: 'założenie',
          description:
            'Sprawdzane kontem Administratora (P-38; ten sam formularz „Nowe zgłoszenie”). „Zmiana obowiązuje od” / „Data likwidacji” – pole kalendarza formularza.',
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        const formularz = await dashboardPage.otworzNoweZgloszenie(RodzajZgloszenia.Utworzenie);
        await expect(formularz.nazwaPelna).toBeVisible();
        await expect(formularz.poleJednostki).toBeHidden();

        // Act
        await formularz.wybierzRodzaj(RodzajZgloszenia.Zmiana);

        // Assert
        await expect(formularz.nazwaPelna).toBeHidden();
        await expect(formularz.poleJednostki).toBeVisible();
        await formularz.wybierzRodzaj(RodzajZgloszenia.Likwidacja);
        await expect(formularz.poleJednostki).toBeVisible();
        await expect(formularz.nazwaPelna).toBeHidden();
      },
    );

    test(
      'TC-401 Zmiana rodzaju zgłoszenia po wypełnieniu części pól',
      {
        tag: ['@TC-401', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@P-71'],
        annotation: {
          type: 'do analizy',
          description:
            'Typ „Brzegowy”. P-71 pkt 1 otwarte (wyczyszczenie czy zachowanie danych) – sprawdzane tylko przełączenie formularza; po powrocie do „Utworzenie” wynik zachowania danych zapisywany w adnotacji raportu.',
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        const { jednostka } = zbudujDaneUtworzenia('TC-401', dane.nowaJednostka);
        const formularz = await dashboardPage.otworzFormularzUtworzeniaJt();
        await formularz.wypelnijNowaJednostke({ nazwaPelna: jednostka.nazwaPelna, ulica: jednostka.ulica });

        // Act
        await formularz.wybierzRodzaj(RodzajZgloszenia.Zmiana);

        // Assert
        await expect(formularz.poleJednostki).toBeVisible();
        await expect(formularz.nazwaPelna).toBeHidden();
        await formularz.wybierzRodzaj(RodzajZgloszenia.Utworzenie);
        test.info().annotations.push({
          type: 'wynik P-71',
          description: `Nazwa pełna po powrocie do „Utworzenie”: „${await formularz.nazwaPelna.inputValue()}”.`,
        });
      },
    );

    test(
      'TC-402 Nowe zgłoszenie bez wybranego rodzaju',
      {
        tag: ['@TC-402', TAGI.priorytet.sredni, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, '@P-71'],
        annotation: {
          type: 'do analizy',
          description:
            'Dev 23.11.2026 (formularz z kafelka Administratora): „Rodzaj zgłoszenia*” ma domyślnie „Utworzenie”, a pola i „Wyślij zgłoszenie” są widoczne od razu – sprzeczne z P-71 pkt 2. Test czerwony do decyzji.',
        },
      },
      async ({ dashboardPage }) => {
        // Arrange
        await dashboardPage.goto();
        const formularz = new ZgloszeniePage(dashboardPage.page);

        // Act
        await dashboardPage.przyciskNoweZgloszenie.click();

        // Assert
        await expect(formularz.rodzajZgloszenia).toBeVisible();
        await expect(formularz.nazwaPelna).toBeHidden();
        await expect(formularz.przyciskWyslij).toBeHidden();
      },
    );
  },
);

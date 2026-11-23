import { znajdzKonto } from '../../src/config/konta';
import { BRAK_KONTA_AKCEPTUJACEGO, BRAK_KONTA_KOC, DEFEKT_ZAPISU_PARAMETRYZACJI } from '../../src/data/blokady';
import { zbudujNumeryTestowe } from '../../src/data/builders/zgloszenie.builder';
import * as ts34Dane from '../../src/data/json/ts34-parametryzacja-pionu-i-jt.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs34 } from '../../src/data/types/parametryzacja.types';
import { expect, test } from '../../src/fixtures';
import {
  przejmijIOtworzParametryzacje,
  sparametryzujIZakoncz,
  zlozUtworzenieJt,
  zlozUtworzenieTypu,
} from '../../src/flows/obieg-zgloszenia.flow';
import { KolumnaHistorii, KolumnaKomorkiMpk } from '../../src/pages/karta-jednostki.page';
import { PoleParametryzacji } from '../../src/pages/parametryzacja.page';
import { StatusZgloszenia } from '../../src/pages/podglad-zgloszenia.page';

const dane: DaneTs34 = ts34Dane;

// Rola pliku: Administrator (parametryzacja; zgłasza też JT); Pion – „Zgłaszający KOC/SJO/Pion”, koszty – akceptujący.
test.use({ rola: Rola.Administrator });

test.describe.configure({ mode: 'default', timeout: 300_000 });

const ZALOZENIE_PARAMETRYZACJI = {
  type: 'założenie',
  description:
    'Ekran parametryzacji JT sprawdzony na dev (23.11.2026): JO1 „Y” + 3 znaki, JO2 „00”, rodzaj MPK do wyboru („E - Projektowanie” domyślnie, „H - Pomocnicze MPK”, „W - Administracja”), numer rozliczeniowy 10200003 / 10201068. Zapis i „Zakończ” niezweryfikowane (pola zablokowane, np. „Region O-ZSI”, też oznaczone jako wymagane). Numery testowe z buildera – zakończenie tworzy jednostki na dev.',
};

test.describe(
  'TS_34 – Parametryzacja i zakończenie utworzenia Pionu i jednostki technicznej',
  {
    tag: ['@TS_34', '@BR-PAR-01', '@BR-NUM-10', '@KO-9', '@KO-10', '@KO-11'],
    annotation: ZALOZENIE_PARAMETRYZACJI,
  },
  () => {
    test(
      'TC-244 Parametry Pionu',
      { tag: ['@TC-244', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        test.fixme(!znajdzKonto(Rola.ZglaszajacyKocSjoPion), BRAK_KONTA_KOC);

        // Arrange
        const zglaszajacy = await dashboardRoli(Rola.ZglaszajacyKocSjoPion);
        const { adres } = await zlozUtworzenieTypu(
          zglaszajacy,
          dane.typPion,
          dane.nowaJednostka,
          zgloszeniaDoWycofania,
          'TC-244',
          false,
        );

        // Act
        const parametryzacja = await przejmijIOtworzParametryzacje(dashboardPage, adres);

        // Assert
        await expect(parametryzacja.literaJo1()).toHaveText(dane.literaY);
        await expect(parametryzacja.pole(PoleParametryzacji.Jo2)).toHaveValue(dane.jo2Pionu);
        await expect(parametryzacja.pole(PoleParametryzacji.Jo3)).toHaveValue(dane.jo3);
        await expect(parametryzacja.naglowekStatystycznej).toHaveCount(0);
        await expect(parametryzacja.pole(PoleParametryzacji.PsJednostkiNadrzednej)).toHaveValue(dane.psNadrzednejPionu);
        await expect(parametryzacja.pole(PoleParametryzacji.NumerRozliczeniowy).locator('option:checked')).toHaveText(
          dane.numerRozliczeniowyPionu,
        );
      },
    );

    test(
      'TC-245 Zakończenie utworzenia Pionu',
      { tag: ['@TC-245', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);

        test.fixme(!znajdzKonto(Rola.ZglaszajacyKocSjoPion), BRAK_KONTA_KOC);

        // Arrange
        const zglaszajacy = await dashboardRoli(Rola.ZglaszajacyKocSjoPion);
        const { adres } = await zlozUtworzenieTypu(
          zglaszajacy,
          dane.typPion,
          dane.nowaJednostka,
          zgloszeniaDoWycofania,
          'TC-245',
          false,
        );
        const parametryzacja = await przejmijIOtworzParametryzacje(dashboardPage, adres);
        const { jo1, ozsi } = zbudujNumeryTestowe();
        const mpk = `${dane.literaY}${jo1}${dane.jo2Pionu}${dane.jo3}`;

        // Act
        await sparametryzujIZakoncz(parametryzacja, { jo1, ozsi });

        // Assert
        const karta = await (await dashboardPage.otworzRejestrJednostek()).otworzKarteJednostki(mpk);
        await expect(karta.znacznikiNaglowka.filter({ hasText: dane.statusAktywna })).toHaveCount(1);
        await expect(karta.wierszKomorkiMpk(`${dane.literaY}${jo1}${dane.jo2Statystyczny}${dane.jo3}`)).toHaveCount(0);
        await expect(karta.kolumnaHistorii(KolumnaHistorii.RodzajZmiany).first()).toHaveText(
          dane.rodzajHistoriiUtworzenie,
        );
      },
    );

    test(
      'TC-246 JT kosztowa – rodzaj MPK W',
      {
        tag: ['@TC-246', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: {
          type: 'założenie',
          description:
            'Akceptację kosztów pokazuje karta / historia z loginem akceptującego (jak TS_19 / TC-135) – niezweryfikowane.',
        },
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);

        test.fixme(!znajdzKonto(Rola.AkceptujacyKoszty), BRAK_KONTA_AKCEPTUJACEGO);

        // Arrange
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const { adres } = await zlozUtworzenieJt(uzytkownik, dane.nowaJednostka, zgloszeniaDoWycofania, 'TC-246', true);
        const akceptujacy = await dashboardRoli(Rola.AkceptujacyKoszty);
        const loginAkceptujacego = await akceptujacy.zalogowanyLogin();
        const widokAkceptujacego = await akceptujacy.otworzZgloszenie(adres);
        await widokAkceptujacego.pobierzDoObslugi();
        await widokAkceptujacego.akceptujKoszty();
        const parametryzacja = await przejmijIOtworzParametryzacje(dashboardPage, adres);
        const numery = zbudujNumeryTestowe();
        const mpkGlowny = `${dane.literaY}${numery.jo1}00${dane.jo3}`;

        // Act
        await sparametryzujIZakoncz(parametryzacja, { ...numery, rodzajMpk: dane.opcjaRodzajuW });

        // Assert
        const karta = await (await dashboardPage.otworzRejestrJednostek()).otworzKarteJednostki(mpkGlowny);
        await expect(karta.komorkaMpk(karta.wierszKomorkiMpk(mpkGlowny), KolumnaKomorkiMpk.RodzajMpk)).toHaveText(
          dane.kodRodzajuW,
        );
        const mpkStatystyczny = `${dane.literaY}${numery.jo1}${dane.jo2Statystyczny}${dane.jo3}`;
        await expect(karta.komorkaMpk(karta.wierszKomorkiMpk(mpkStatystyczny), KolumnaKomorkiMpk.RodzajMpk)).toHaveText(
          dane.kodRodzajuH,
        );
        await expect(karta.page.getByRole('main')).toContainText(loginAkceptujacego);
      },
    );

    test(
      'TC-247 JT niekosztowa – rodzaj MPK H',
      {
        tag: ['@TC-247', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: [
          {
            type: 'założenie',
            description:
              'JT niekosztową zgłasza Administrator (P-38 – może zgłaszać JT) i sam ją obsługuje. Administrator wybiera rodzaj „H” i numer 10201068 (z zapisem w O-ZSI).',
          },
          {
            type: 'do analizy',
            description:
              'Dev 23.11.2026: domyślny rodzaj MPK JT niekosztowej to „E - Projektowanie”, a [FIG] – „H”. Asercja miękka (`expect.soft`) przed wyborem.',
          },
        ],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);

        // Arrange
        const { adres } = await zlozUtworzenieJt(
          dashboardPage,
          dane.nowaJednostka,
          zgloszeniaDoWycofania,
          'TC-247',
          false,
        );
        const parametryzacja = await przejmijIOtworzParametryzacje(dashboardPage, adres);
        await expect
          .soft(parametryzacja.pole(PoleParametryzacji.RodzajMpk).locator('option:checked'), 'domyślny rodzaj MPK')
          .toHaveText(dane.opcjaRodzajuH);
        const numery = zbudujNumeryTestowe();
        const mpkGlowny = `${dane.literaY}${numery.jo1}00${dane.jo3}`;

        // Act
        const zakonczone = await sparametryzujIZakoncz(parametryzacja, {
          ...numery,
          rodzajMpk: dane.opcjaRodzajuH,
          numerRozliczeniowy: dane.numerRozliczeniowyJt,
        });

        // Assert
        await expect(zakonczone.status(StatusZgloszenia.Zakonczone)).toBeVisible();
        const karta = await (await dashboardPage.otworzRejestrJednostek()).otworzKarteJednostki(mpkGlowny);
        await expect(karta.komorkaMpk(karta.wierszKomorkiMpk(mpkGlowny), KolumnaKomorkiMpk.RodzajMpk)).toHaveText(
          dane.kodRodzajuH,
        );
        await expect(karta.pole(dane.etykietaNumeruRozliczeniowego)).toHaveText(dane.numerRozliczeniowyJt);
      },
    );
  },
);

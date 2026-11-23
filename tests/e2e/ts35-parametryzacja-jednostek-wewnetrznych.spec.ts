import { znajdzKonto } from '../../src/config/konta';
import { BRAK_KONTA_KOC, DEFEKT_ZAPISU_PARAMETRYZACJI } from '../../src/data/blokady';
import { type NumeryTestowe, zbudujNumeryTestowe } from '../../src/data/builders/zgloszenie.builder';
import * as ts35Dane from '../../src/data/json/ts35-parametryzacja-jednostek-wewnetrznych.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs35 } from '../../src/data/types/parametryzacja.types';
import { expect, test } from '../../src/fixtures';
import {
  przejmijIOtworzParametryzacje,
  sparametryzujIZakoncz,
  zlozUtworzenieZJednostkamiWewnetrznymi,
} from '../../src/flows/obieg-zgloszenia.flow';
import type { DashboardPage } from '../../src/pages/dashboard.page';
import { EtykietaPola, KolumnaKomorkiMpk } from '../../src/pages/karta-jednostki.page';
import { type ParametryzacjaPage, PoleParametryzacji } from '../../src/pages/parametryzacja.page';

const dane: DaneTs35 = ts35Dane;

// Rola pliku: Administrator (parametryzacja); KOC z jednostkami wewnętrznymi zgłasza „Zgłaszający KOC/SJO/Pion”.
test.use({ rola: Rola.Administrator });

test.describe.configure({ mode: 'default', timeout: 300_000 });

const ZALOZENIE_JEDNOSTEK = {
  type: 'założenie',
  description:
    'Sekcje jednostek wewnętrznych na ekranie parametryzacji („Jednostka wewnętrzna <n>”, JO2 04 / 97, O-ZSI) i MPK jednostki wewnętrznej <litera><JO1>04<JO3>, jej statystycznej <litera><JO1>97<JO3 jednostki> – wg [FIG] (przykład Z0B40400 / Z0B49704), niezweryfikowane na dev. Numery testowe z buildera.',
};

/** Jednostka wewnętrzna 1 – z własnym PS i statystyczną; 2 – bez (TC-250). */
const ODPOWIEDZI_JEDNOSTEK: ('Tak' | 'Nie')[] = ['Tak', 'Nie'];

/**
 * Uzupełnia sekcje jednostek wewnętrznych: JO2 „04” i testowy O-ZSI (prefiks „T” + numer jednostki).
 * @param parametryzacja - ekran parametryzacji
 * @param numery - numery testowe jednostki głównej
 */
async function wypelnijJednostkiWewnetrzne(parametryzacja: ParametryzacjaPage, numery: NumeryTestowe): Promise<void> {
  for (const [i] of ODPOWIEDZI_JEDNOSTEK.entries()) {
    const sekcja = parametryzacja.sekcjaJednostkiWewnetrznej(i + 1);
    await parametryzacja
      .poleWSekcji(sekcja, PoleParametryzacji.Jo2)
      .selectOption(dane.jo2JednostkiWewnetrznej[0] ?? '');
    await parametryzacja.poleWSekcji(sekcja, PoleParametryzacji.Ozsi).fill(`${numery.ozsi.slice(0, 3)}${i + 1}`);
  }
}

/**
 * Zgłoszenie KOC z dwiema jednostkami wewnętrznymi, akceptacja i otwarta parametryzacja.
 * @param administrator - dashboard Administratora
 * @param dashboardRoli - fixture otwierający dashboard innej roli
 * @param doSprzatania - lista zgłoszeń do sprzątania
 * @param idPrzypadku - identyfikator przypadku
 * @returns nazwy i ekran parametryzacji
 */
async function kocZJednostkamiWParametryzacji(
  administrator: DashboardPage,
  dashboardRoli: (rola: Rola) => Promise<DashboardPage>,
  doSprzatania: string[],
  idPrzypadku: string,
): Promise<{ nazwaPelna: string; nazwyWewnetrznych: string[]; parametryzacja: ParametryzacjaPage }> {
  const zglaszajacy = await dashboardRoli(Rola.ZglaszajacyKocSjoPion);
  const { adres, nazwaPelna, nazwyWewnetrznych } = await zlozUtworzenieZJednostkamiWewnetrznymi(
    zglaszajacy,
    dane.typKoc,
    dane.nowaJednostka,
    doSprzatania,
    idPrzypadku,
    ODPOWIEDZI_JEDNOSTEK,
  );
  return { nazwaPelna, nazwyWewnetrznych, parametryzacja: await przejmijIOtworzParametryzacje(administrator, adres) };
}

/**
 * Pełne utworzenie KOC z dwiema jednostkami wewnętrznymi (parametryzacja + „Zakończ”).
 * @param administrator - dashboard Administratora
 * @param dashboardRoli - fixture otwierający dashboard innej roli
 * @param doSprzatania - lista zgłoszeń do sprzątania
 * @param idPrzypadku - identyfikator przypadku
 * @returns numery, MPK główny i nazwy jednostek wewnętrznych
 */
async function zakonczoneKocZJednostkami(
  administrator: DashboardPage,
  dashboardRoli: (rola: Rola) => Promise<DashboardPage>,
  doSprzatania: string[],
  idPrzypadku: string,
): Promise<{ numery: NumeryTestowe; mpkGlowny: string; nazwyWewnetrznych: string[] }> {
  const { nazwyWewnetrznych, parametryzacja } = await kocZJednostkamiWParametryzacji(
    administrator,
    dashboardRoli,
    doSprzatania,
    idPrzypadku,
  );
  const numery = zbudujNumeryTestowe();
  await wypelnijJednostkiWewnetrzne(parametryzacja, numery);
  await sparametryzujIZakoncz(parametryzacja, numery);
  return { numery, mpkGlowny: `${dane.literaZ}${numery.jo1}0000`, nazwyWewnetrznych };
}

test.describe(
  'TS_35 – Parametryzacja jednostek wewnętrznych KOC i SJO',
  { tag: ['@TS_35', '@BR-PAR-01', '@KO-11', '@KO-8.3', '@KO-16.4'], annotation: ZALOZENIE_JEDNOSTEK },
  () => {
    test.fixme(!znajdzKonto(Rola.ZglaszajacyKocSjoPion), BRAK_KONTA_KOC);

    test(
      'TC-248 Numery jednostki wewnętrznej',
      { tag: ['@TC-248', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        // Arrange
        const { parametryzacja } = await kocZJednostkamiWParametryzacji(
          dashboardPage,
          dashboardRoli,
          zgloszeniaDoWycofania,
          'TC-248',
        );
        const sekcja = parametryzacja.sekcjaJednostkiWewnetrznej(1);
        const { ozsi } = zbudujNumeryTestowe();

        // Act
        await parametryzacja
          .poleWSekcji(sekcja, PoleParametryzacji.Jo2)
          .selectOption(dane.jo2JednostkiWewnetrznej[0] ?? '');
        await parametryzacja.poleWSekcji(sekcja, PoleParametryzacji.Ozsi).fill(ozsi.slice(1));

        // Assert
        await expect(sekcja.getByText(dane.literaZ, { exact: true }).first()).toBeVisible();
        await expect(parametryzacja.poleWSekcji(sekcja, PoleParametryzacji.Jo2).locator('option')).toHaveText(
          dane.jo2JednostkiWewnetrznej,
        );
        await expect(parametryzacja.poleWSekcji(sekcja, PoleParametryzacji.Ozsi)).toHaveValue(
          new RegExp(`^${dane.literaZ}`),
        );
      },
    );

    test(
      'TC-249 Własna jednostka statystyczna jednostki wewnętrznej',
      { tag: ['@TC-249', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e] },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);

        // Arrange
        const { numery, mpkGlowny } = await zakonczoneKocZJednostkami(
          dashboardPage,
          dashboardRoli,
          zgloszeniaDoWycofania,
          'TC-249',
        );
        const mpkWewnetrznej = `${dane.literaZ}${numery.jo1}0400`;
        const mpkStatystycznejWewnetrznej = `${dane.literaZ}${numery.jo1}${dane.jo2Statystyczny}04`;

        // Act
        const karta = await (await dashboardPage.otworzRejestrJednostek()).otworzKarteJednostki(mpkGlowny);

        // Assert
        await expect(karta.wierszKomorkiMpk(mpkWewnetrznej)).toHaveCount(1);
        await expect(
          karta.komorkaMpk(karta.wierszKomorkiMpk(mpkStatystycznejWewnetrznej), KolumnaKomorkiMpk.RodzajMpk),
        ).toHaveText(dane.rodzajStatystycznej);
      },
    );

    test(
      'TC-250 Jednostka wewnętrzna bez własnego PS',
      {
        tag: ['@TC-250', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: { type: 'uwaga', description: 'Typ „Brzegowy” – oczekiwany wynik pozytywny (KO 8.3).' },
      },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);

        // Arrange
        const { mpkGlowny, nazwyWewnetrznych } = await zakonczoneKocZJednostkami(
          dashboardPage,
          dashboardRoli,
          zgloszeniaDoWycofania,
          'TC-250',
        );
        const rejestr = await dashboardPage.otworzRejestrJednostek();
        const kartaGlowna = await rejestr.otworzKarteJednostki(mpkGlowny);
        const psGlownej = (await kartaGlowna.pole(EtykietaPola.Ps).innerText()).trim();

        // Act
        await rejestr.wyszukaj(nazwyWewnetrznych[1] ?? '');
        const karta = await rejestr.otworzKarte(0);

        // Assert
        await expect(karta.nazwaWNaglowku).toHaveText(nazwyWewnetrznych[1] ?? '');
        await expect(karta.pole(EtykietaPola.Ps)).toHaveText(new RegExp(`^(${psGlownej}|—|Nie występuje)$`));
      },
    );

    test(
      'TC-251 Struktura KOC z jednostkami wewnętrznymi na karcie',
      { tag: ['@TC-251', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        test.fixme(true, DEFEKT_ZAPISU_PARAMETRYZACJI);

        // Arrange
        const { numery, mpkGlowny, nazwyWewnetrznych } = await zakonczoneKocZJednostkami(
          dashboardPage,
          dashboardRoli,
          zgloszeniaDoWycofania,
          'TC-251',
        );
        const uzytkownik = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const rejestr = await uzytkownik.otworzRejestrJednostek();

        // Act
        const karta = await rejestr.otworzKarteJednostki(mpkGlowny);

        // Assert
        await expect(karta.wierszKomorkiMpk(mpkGlowny)).toHaveCount(1);
        await expect(karta.wierszKomorkiMpk(`${dane.literaZ}${numery.jo1}${dane.jo2Statystyczny}00`)).toHaveCount(1);
        for (const nazwa of nazwyWewnetrznych) {
          await expect(karta.tabelaKomorekMpk.getByRole('row').filter({ hasText: nazwa }), nazwa).not.toHaveCount(0);
        }
        const kartaWewnetrznej = await karta.przejdzDoJednostkiZTabeli(`${dane.literaZ}${numery.jo1}0400`);
        await expect(kartaWewnetrznej.nazwaWNaglowku).toHaveText(nazwyWewnetrznych[0] ?? '');
      },
    );

    test(
      'TC-252 Dodanie jednostki wewnętrznej do istniejącej KOC – realizacja',
      { tag: ['@TC-252', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e] },
      async ({ dashboardPage, dashboardRoli, zgloszeniaDoWycofania }) => {
        test.fixme(
          true,
          'Dev 23.11.2026: formularz zmiany nie ma dodawania jednostek wewnętrznych ([FIG] „dodanie struktury zgłoszeniem zmiany”) – nie da się przygotować zgłoszenia.',
        );

        // Arrange
        // TODO [ZAŁOŻENIE]: zgłoszenie zmiany KOC z nową jednostką wewnętrzną (Zgłaszający KOC) – po udostępnieniu w formularzu.
        const { mpkGlowny } = await zakonczoneKocZJednostkami(
          dashboardPage,
          dashboardRoli,
          zgloszeniaDoWycofania,
          'TC-252',
        );

        // Act
        const karta = await (await dashboardPage.otworzRejestrJednostek()).otworzKarteJednostki(mpkGlowny);

        // Assert
        await expect(karta.wierszKomorkiMpk(mpkGlowny)).toHaveCount(1);
      },
    );
  },
);

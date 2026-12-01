// Przypadki TS_16 zależne od P-38 – Administrator nie zgłasza likwidacji KOC/SJO/Pion (ustalenie 01.12.2026: przyjęte jako
// stała cecha aplikacji, nie defekt). Folder `tests/zablokowane-p38` jest poza biegiem testów (`testMatch` w
// playwright.config.ts). Pozostałe przypadki TS_16: `tests/e2e/ts16-zgloszenie-likwidacji.spec.ts`.
import { dataEwi } from '../../src/components/kalendarz.component';
import { dataZaDni, zbudujDaneZgloszenia } from '../../src/data/builders/zgloszenie.builder';
import * as ts16Dane from '../../src/data/json/ts16-zgloszenie-likwidacji.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs16 } from '../../src/data/types/zgloszenia.types';
import { expect, test } from '../../src/fixtures';
import { StatusZgloszenia } from '../../src/pages/podglad-zgloszenia.page';
import { RodzajZgloszenia } from '../../src/pages/zgloszenie.page';

const dane: DaneTs16 = ts16Dane;

// Administrator – scenariusz nie sprawdza uprawnień (zasada: domyślnie konto Administratora, P-38).
test.use({ rola: Rola.Administrator });

// Dobór jednostki przegląda karty na dev (wolne) – dłuższy limit testu.
test.describe.configure({ timeout: 180_000 });

const DEFEKT_LIKWIDACJI_KOC = {
  type: 'defekt',
  description:
    'Dev 25.11.2026 (Administrator): „Nowe zgłoszenie” → „Likwidacja” – wyszukiwarka nie zwraca KOC/SJO/Pion po MPK (0 opcji), karty KOC/SJO/Pion bez „Zgłoś likwidację”. Wg P-38 (zmiana 25.11.2026) na potrzeby testów Administrator może wszystko – test pominięty (fixme) do czasu poprawki.',
};

const BRAK_DANYCH_TC116 = {
  type: 'blokada',
  description:
    'Dev 25.11.2026: brak aktywnej KOC z regionem „Z – jednostka specjalistyczna” („Brak jednostek dla podanych kryteriów.”) – po poprawce defektu potrzebna KOC z literą Z i aktywną jednostką wewnętrzną.',
};

const ZALOZENIE_ADMINISTRATORA_KOC = {
  type: 'założenie',
  description:
    'P-38 (zmiana 25.11.2026): likwidację KOC/SJO/Pion zgłasza Administrator („Nowe zgłoszenie” → „Likwidacja” → wybór jednostki po MPK, P-70). Jednostka = pierwsza aktywna danego typu z Rejestru (karty KOC/SJO/Pion Administratora nie pokazują akcji zgłoszeń).',
};

test.describe(
  'TS_16 – Zgłoszenie likwidacji istniejącej jednostki',
  { tag: ['@TS_16', '@BR-ZGL-01', '@BR-PAR-03', '@KO-15.1'] },
  () => {
    for (const [tc, typ, jednostka, priorytet, regresja, ko] of [
      ['TC-108', 'KOC', dane.jednostki.koc, TAGI.priorytet.wysoki, true, '@KO-15.4'],
      ['TC-109', 'SJO', dane.jednostki.sjo, TAGI.priorytet.sredni, false, '@KO-15.4'],
      ['TC-110', 'Pionu', dane.jednostki.pion, TAGI.priorytet.sredni, false, '@KO-15.5'],
    ] as const) {
      test(
        `${tc} Zgłoszenie likwidacji ${typ}`,
        {
          tag: [
            `@${tc}`,
            priorytet,
            TAGI.rodzaj.pozytywny,
            TAGI.warstwa.e2e,
            ...(regresja ? [TAGI.kwalifikacja.regresja] : []),
            ko,
          ],
          annotation: [DEFEKT_LIKWIDACJI_KOC, ZALOZENIE_ADMINISTRATORA_KOC],
        },
        async ({ dashboardPage, zgloszeniaDoWycofania }) => {
          // Arrange
          // TODO [ZAŁOŻENIE]: jednostka bez jednostek wewnętrznych / podrzędnych – Rejestr nie ma takiego filtra.
          const zgloszenie = zbudujDaneZgloszenia(tc);
          const dataLikwidacji = dataZaDni(dane.dniDoLikwidacji);
          const rejestr = await dashboardPage.otworzRejestrJednostek();
          const mpk = await rejestr.mpkPierwszejJednostki(jednostka.filtry);
          const formularz = await dashboardPage.otworzNoweZgloszenie(RodzajZgloszenia.Likwidacja);
          await formularz.wybierzJednostke(mpk);
          await formularz.kalendarz.ustaw(dataLikwidacji);

          // Act
          const podglad = await formularz.wyslij(zgloszenie.uzasadnienie);
          zgloszeniaDoWycofania.push(podglad.adres());

          // Assert
          await podglad.expectLoaded();
          await expect(podglad.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
          await expect(podglad.daneZgloszenia).toContainText(RodzajZgloszenia.Likwidacja);
          await expect(podglad.daneZgloszenia).toContainText(jednostka.typWPodgladzie);
          await expect(podglad.daneZgloszenia).toContainText(dataEwi(dataLikwidacji));
        },
      );
    }

    test(
      'TC-116 Likwidacja KOC z aktywną jednostką wewnętrzną',
      {
        tag: [
          '@TC-116',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.negatywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.regresja,
          '@KO-15.6',
        ],
        annotation: [
          DEFEKT_LIKWIDACJI_KOC,
          BRAK_DANYCH_TC116,
          ZALOZENIE_ADMINISTRATORA_KOC,
          {
            type: 'założenie',
            description:
              'P-25: blokada przy wysyłce zgłoszenia; treść komunikatu nieustalona – szukany fragment „podrzędn”.',
          },
        ],
      },
      async ({ dashboardPage, zgloszeniaDoWycofania }) => {
        // Arrange
        // TODO [ZAŁOŻENIE]: KOC z literą Z i aktywną jednostką wewnętrzną – Rejestr nie ma takiego filtra (pierwsza KOC z Z).
        const zgloszenie = zbudujDaneZgloszenia('TC-116');
        const rejestr = await dashboardPage.otworzRejestrJednostek();
        const mpk = await rejestr.mpkPierwszejJednostki(dane.tc116.filtry);
        const formularz = await dashboardPage.otworzNoweZgloszenie(RodzajZgloszenia.Likwidacja);
        await formularz.wybierzJednostke(mpk);
        await formularz.kalendarz.ustaw(dataZaDni(dane.dniDoLikwidacji));
        await formularz.uzasadnienie.fill(zgloszenie.uzasadnienie);
        // Gdy walidacja nie zadziała, fixture wycofa zgłoszenie otwarte na końcu testu.
        void zgloszeniaDoWycofania;

        // Act
        await formularz.sprobujWyslac();

        // Assert
        await expect(formularz.komunikatZFragmentem(dane.tc116.fragmentKomunikatu)).toBeVisible();
        await expect(formularz.page).toHaveURL(/RequestId=0/);
      },
    );
  },
);

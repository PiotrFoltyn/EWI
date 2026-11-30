import * as ts24Dane from '../../src/data/json/ts24-powiadomienia-mailowe.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs24 } from '../../src/data/types/zgloszenia.types';
import { expect, test } from '../../src/fixtures';
import {
  poprawIWyslij,
  przejmij,
  przejmijIZaakceptuj,
  przejmijIZwroc,
  zlozZmiane,
} from '../../src/flows/obieg-zgloszenia.flow';
import type { DashboardPage } from '../../src/pages/dashboard.page';

const dane: DaneTs24 = ts24Dane;

// Przejścia wykonuje Administrator (P-38): rola pliku i zgłaszający w osobnym kontekście (`dashboardRoli`).
test.use({ rola: Rola.Administrator });

test.describe.configure({ mode: 'default', timeout: 240_000 });

const BRAK_SKRZYNEK =
  'Brak dostępu do skrzynek testowych zgłaszającego, „Akceptujących koszty” i administratorów (np. Mailpit / Graph API) – nie da się sprawdzić maili.';

/** Uczestnicy obiegu i lista sprzątania dla przejścia statusu. */
interface KontekstPrzejscia {
  administrator: DashboardPage;
  zglaszajacy: DashboardPage;
  doZamkniecia: string[];
  idPrzypadku: string;
}

/** Przejście statusu: przygotowanie stanu wyjściowego (Arrange) i samo przejście (Act). */
interface Przejscie {
  /** @returns adres zgłoszenia w stanie wyjściowym (pusty, gdy przejściem jest złożenie) */
  przygotuj: (k: KontekstPrzejscia) => Promise<string>;
  wykonaj: (k: KontekstPrzejscia, adres: string) => Promise<void>;
}

/**
 * Składa zgłoszenie zmiany jako zgłaszający (stan „Zarejestrowane”).
 * @param k - kontekst przejścia
 * @returns adres zgłoszenia
 */
async function zarejestrowane(k: KontekstPrzejscia): Promise<string> {
  return (await zlozZmiane(k.zglaszajacy, dane.filtryAktywnejJt, k.doZamkniecia, k.idPrzypadku, dane.dniDoZmiany))
    .adres;
}

/**
 * Składa i przejmuje zgłoszenie (stan „W realizacji”).
 * @param k - kontekst przejścia
 * @returns adres zgłoszenia
 */
async function wRealizacji(k: KontekstPrzejscia): Promise<string> {
  const adres = await zarejestrowane(k);
  await przejmij(k.administrator, adres);
  return adres;
}

/** Przejścia statusów z przypadków TS_24 (klucz = `przejscie` z .json). */
const PRZEJSCIA: Record<string, Przejscie> = {
  zlozenie: {
    przygotuj: () => Promise.resolve(''),
    wykonaj: async (k) => {
      await zarejestrowane(k);
    },
  },
  przejecie: {
    przygotuj: zarejestrowane,
    wykonaj: async (k, adres) => {
      await przejmij(k.administrator, adres);
    },
  },
  zwrot: {
    przygotuj: wRealizacji,
    wykonaj: async (k, adres) => {
      await (await k.administrator.otworzZgloszenie(adres)).zwrocDoPoprawy(dane.komentarz);
    },
  },
  ponowneWyslanie: {
    przygotuj: async (k) => {
      const adres = await zarejestrowane(k);
      await przejmijIZwroc(k.administrator, adres, dane.komentarz);
      return adres;
    },
    wykonaj: async (k, adres) => {
      await poprawIWyslij(k.zglaszajacy, adres, k.idPrzypadku);
    },
  },
  odrzucenie: {
    przygotuj: wRealizacji,
    wykonaj: async (k, adres) => {
      await (await k.administrator.otworzZgloszenie(adres)).odrzuc(dane.komentarz);
    },
  },
  akceptacja: {
    przygotuj: wRealizacji,
    wykonaj: async (k, adres) => {
      await (await k.administrator.otworzZgloszenie(adres)).zaakceptuj();
    },
  },
  zakonczenie: {
    przygotuj: async (k) => {
      const adres = await zarejestrowane(k);
      await przejmijIZaakceptuj(k.administrator, adres);
      return adres;
    },
    wykonaj: async (k, adres) => {
      await (await (await k.administrator.otworzZgloszenie(adres)).przejdzDoZmianyDanych()).zapiszZmianyWJednostce();
    },
  },
  wycofanie: {
    przygotuj: zarejestrowane,
    wykonaj: async (k, adres) => {
      await (await k.zglaszajacy.otworzZgloszenie(adres)).wycofaj(dane.komentarz);
    },
  },
  anulowanieZwrotu: {
    przygotuj: wRealizacji,
    wykonaj: async (k, adres) => {
      const podglad = await k.administrator.otworzZgloszenie(adres);
      await podglad.otworzZwrotDoPoprawy();
      await podglad.anulujZwrot();
    },
  },
};

/**
 * Punkt integracji ze skrzynką testową – maile do odbiorcy dotyczące zgłoszenia.
 * TODO [ZAŁOŻENIE]: podłączyć skrzynkę testową (np. Mailpit / Graph API) po udostępnieniu przez zespół.
 * @param idPrzypadku - przypadek (do wyboru odbiorcy i zgłoszenia)
 * @returns treści maili
 */
function pobierzMaile(idPrzypadku: string): Promise<string[]> {
  return Promise.reject(new Error(`${BRAK_SKRZYNEK} (${idPrzypadku})`));
}

test.describe(
  'TS_24 – Powiadomienia mailowe przy zmianie statusu zgłoszenia',
  { tag: ['@TS_24', '@BR-ADM-03', '@BR-ZGL-05', '@KO-2.2', '@KO-3.1', '@KO-3.2'] },
  () => {
    for (const przypadek of dane.przypadki) {
      const przejscie = PRZEJSCIA[przypadek.przejscie ?? 'zlozenie'];
      const blokada = przypadek.blokada ?? BRAK_SKRZYNEK;
      const oczekiwanaLiczbaMaili = przypadek.rodzaj === 'negatywny' ? 0 : 1;
      const tagPriorytetu = TAGI.priorytet[przypadek.priorytet as keyof typeof TAGI.priorytet];
      const tagRodzaju = TAGI.rodzaj[przypadek.rodzaj as keyof typeof TAGI.rodzaj];
      const tagSmoke = przypadek.smoke ? TAGI.kwalifikacja.smoke : TAGI.warstwa.e2e;
      const tagRegresji = przypadek.regresja ? TAGI.kwalifikacja.regresja : TAGI.warstwa.e2e;

      test(
        `${przypadek.id} ${przypadek.nazwa}`,
        {
          // Brak smoke / regresji = powtórzony tag warstwy (Playwright ignoruje duplikaty tagów).
          tag: [`@${przypadek.id}`, tagPriorytetu, tagRodzaju, TAGI.warstwa.e2e, tagSmoke, tagRegresji],
          annotation: { type: 'oczekiwany mail', description: przypadek.oczekiwanyMail },
        },
        async ({ dashboardPage, dashboardRoli, zgloszeniaDoZamkniecia }) => {
          test.fixme(true, blokada);

          // Arrange
          const k: KontekstPrzejscia = {
            administrator: dashboardPage,
            zglaszajacy: await dashboardRoli(Rola.Administrator),
            doZamkniecia: zgloszeniaDoZamkniecia,
            idPrzypadku: przypadek.id,
          };
          const adres = await przejscie.przygotuj(k);

          // Act
          await przejscie.wykonaj(k, adres);

          // Assert
          expect(await pobierzMaile(przypadek.id)).toHaveLength(oczekiwanaLiczbaMaili);
        },
      );
    }
  },
);

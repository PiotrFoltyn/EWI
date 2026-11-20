import type { Locator } from '@playwright/test';
import type { TabelaJednostek } from '../../src/components/tabela-jednostek.component';
import * as ts12Dane from '../../src/data/json/ts12-weryfikacja-zasilenia-katalogu.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs12 } from '../../src/data/types/import.types';
import { expect, test } from '../../src/fixtures';
import type { DashboardPage } from '../../src/pages/dashboard.page';
import { type ImportJednostekPage, KolumnaHistoriiImportow } from '../../src/pages/import-jednostek.page';
import { KategoriaImportu } from '../../src/pages/raport-importu.page';
import { ADRES_ZARZADZANIA } from '../../src/pages/zarzadzanie.page';

const dane: DaneTs12 = ts12Dane;

// TC-65 – TC-69 – Administrator (import jest w Zarządzanie); TC-70 – Użytkownik podstawowy w osobnym kontekście.
test.use({ rola: Rola.Administrator });

const ZALOZENIE_BEZ_IMPORTU = {
  type: 'założenie',
  description:
    'P-49: import tylko przed uruchomieniem, dev jest współdzielony – testy NIE importują plików, tylko weryfikują import wzorcowych plików (Temat 5013 27.10 + MPK_DICT 28.10) z historii importów dev (13.11.2026).',
};

/**
 * Otwiera zakładkę „Import jednostek” w panelu Zarządzanie.
 * @param dashboardPage - dashboard zalogowanego Administratora
 * @returns załadowana zakładka importu
 */
async function otworzImport(dashboardPage: DashboardPage): Promise<ImportJednostekPage> {
  return (await dashboardPage.otworzZarzadzanie()).otworzImport();
}

test.describe(
  'TS_12 – Weryfikacja zasilenia katalogu',
  { tag: ['@TS_12', '@BR-DAN-01', '@BR-DAN-02', '@KO-24.4', '@KO-24.5'] },
  () => {
    test(
      'TC-65 Raport migracji – liczby rekordów',
      {
        tag: ['@TC-65', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          ZALOZENIE_BEZ_IMPORTU,
          {
            type: 'założenie',
            description:
              'Kategorie z arkusza („zmigrowane prawidłowo”, „z problemem danych”, „niezmigrowane”) = 5 kafelków raportu EWI (bez konfliktów, z konfliktem między plikami, z problemem danych, nie zaimportowano, zarządzane w EWI).',
          },
          {
            type: 'do analizy',
            description:
              'Arkusz (18.11): 17 350 + 30 + 38 + 24 707 = 42 125 jednostek; raport EWI (dev 20.11.2026): 42 111; unia MPK z kolumn JO1–JO3 obu plików: 42 112. Liczby z arkusza liczone po kolumnie „Kod jednostki MPK” – do wyjaśnienia z analitykiem.',
          },
        ],
      },
      async ({ dashboardPage }) => {
        // Arrange
        const { mpkWspolnych, mpkTylkoWTemat5013, mpkAktywnychTylkoWMpkDict, mpkZlikwidowanychZMpkDict } = dane.tc65;
        const oczekiwanaLiczbaJednostek =
          mpkWspolnych + mpkTylkoWTemat5013 + mpkAktywnychTylkoWMpkDict + mpkZlikwidowanychZMpkDict;
        const importJednostek = await otworzImport(dashboardPage);
        const wiersz = importJednostek.wierszImportu(dane.plikTemat5013, dane.plikMpkDict);

        // Act
        const raport = await importJednostek.otworzRaport(wiersz);

        // Assert
        const liczbaJednostek = await raport.liczbaJednostek();
        let sumaKategorii = 0;
        for (const kategoria of Object.values(KategoriaImportu)) {
          sumaKategorii += await raport.licznik(kategoria);
        }
        expect(sumaKategorii, 'suma kategorii = liczba jednostek w raporcie').toBe(liczbaJednostek);
        expect(liczbaJednostek, 'liczba jednostek = unikalne MPK z obu plików').toBe(oczekiwanaLiczbaJednostek);
      },
    );

    const kontrolaIdentyfikatorow: [string, string[], (tabela: TabelaJednostek, id: string) => Locator][] = [
      ['MPK', dane.tc66.listaKontrolnaMpk, (tabela, id) => tabela.wierszeZMpk(id)],
      ['O-ZSI', dane.tc66.listaKontrolnaOzsi, (tabela, id) => tabela.wierszeZOzsi(id)],
    ];
    for (const [rodzaj, identyfikatory, wierszeZIdentyfikatorem] of kontrolaIdentyfikatorow) {
      for (const identyfikator of identyfikatory) {
        test(
          `TC-66 Brak duplikatów MPK i O-ZSI po zasileniu – ${rodzaj} ${identyfikator}`,
          {
            tag: [
              '@TC-66',
              TAGI.priorytet.wysoki,
              TAGI.rodzaj.pozytywny,
              TAGI.warstwa.e2e,
              TAGI.kwalifikacja.regresja,
              '@KO-19.2',
            ],
            annotation: {
              type: 'założenie',
              description:
                'P-13: kontrola całościowa zapytaniem na bazie poza zakresem e2e – automat sprawdza listę kontrolną aktywnych jednostek (dev 20.11.2026) w Rejestrze.',
            },
          },
          async ({ dashboardPage }) => {
            // Arrange
            const rejestr = await dashboardPage.otworzRejestrJednostek();

            // Act
            await rejestr.wyszukaj(identyfikator);

            // Assert
            await expect(rejestr.tabela.wiersze).toHaveCount(1);
            await expect(wierszeZIdentyfikatorem(rejestr.tabela, identyfikator)).toHaveCount(1);
          },
        );
      }
    }

    test(
      'TC-67 Ponowny import tego samego pliku nie tworzy duplikatów',
      {
        tag: ['@TC-67', TAGI.priorytet.wysoki, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: [
          ZALOZENIE_BEZ_IMPORTU,
          {
            type: 'założenie',
            description:
              'Ponowny import = import wzorcowych plików wykonany na dev 13.11.2026 po pierwszym zasileniu (poprzedni wiersz historii). Wynik sprawdzany w historii importów: 0 dodanych, 0 zmienionych, ta sama liczba jednostek.',
          },
        ],
      },
      async ({ dashboardPage }) => {
        // Arrange
        const zarzadzanie = await dashboardPage.otworzZarzadzanie();

        // Act
        const importJednostek = await zarzadzanie.otworzImport();

        // Assert
        const ponowny = importJednostek.wierszImportu(dane.plikTemat5013, dane.plikMpkDict);
        const poprzedni = importJednostek.wierszPoprzedniegoImportu(ponowny);
        await expect(importJednostek.komorka(poprzedni, KolumnaHistoriiImportow.Status)).toHaveText(
          dane.statusZakonczonegoImportu,
        );
        const jednostekPoprzednio = await importJednostek.liczba(poprzedni, KolumnaHistoriiImportow.Jednostki);
        await expect(importJednostek.komorka(ponowny, KolumnaHistoriiImportow.Status)).toHaveText(
          dane.statusZakonczonegoImportu,
        );
        await expect(importJednostek.komorka(ponowny, KolumnaHistoriiImportow.Dodane)).toHaveText('0');
        await expect(importJednostek.komorka(ponowny, KolumnaHistoriiImportow.Zmienione)).toHaveText('0');
        await expect(importJednostek.komorka(ponowny, KolumnaHistoriiImportow.Jednostki)).toHaveText(
          String(jednostekPoprzednio),
        );
      },
    );

    test(
      'TC-68 Plik z błędnymi wierszami – raport wskazuje odrzucone',
      {
        tag: [
          '@TC-68',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.negatywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.regresja,
          '@KO-19.5',
        ],
      },
      async ({ dashboardPage }) => {
        test.fixme(
          true,
          'P-49 / P-13: wymaga importu pliku MPK_DICT z 3 błędnymi wierszami – import zmienia dane współdzielonego dev i jest dopuszczony tylko przed uruchomieniem. Do wykonania na środowisku izolowanym.',
        );

        // Arrange
        // TODO [ZAŁOŻENIE]: pliki z `src/data/pliki` – MPK_DICT z pustym MPK, MPK 7-znakowym i duplikatem MPK.
        const importJednostek = await otworzImport(dashboardPage);
        const wiersz = importJednostek.wierszeHistorii.first();

        // Act
        const raport = await importJednostek.otworzRaport(wiersz);

        // Assert
        await expect(raport.kategoria(KategoriaImportu.NieZaimportowano)).toBeVisible();
      },
    );

    test(
      'TC-69 Odtworzenie struktury nadrzędna–podrzędna po zasileniu',
      {
        tag: ['@TC-69', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: { type: 'założenie', description: 'KO 16.4; dane: pion Y4D00300 (TS_05, partia 72).' },
      },
      async ({ dashboardPage }) => {
        test.fixme(
          true,
          'P-06: pliki źródłowe nie mają relacji pion → jednostka (kolumna „PS jednostki nadrzędnej” wskazuje dla departamentów ich własny PS), a sekcja struktury karty pokazuje grupę MPK o wspólnym prefiksie, nie jednostki podrzędne. Do wyjaśnienia z analitykiem, która kolumna pliku jest źródłem relacji.',
        );

        // Arrange
        const { mpkNadrzednej, mpkPodrzednychZPliku } = dane.tc69;
        const rejestr = await dashboardPage.otworzRejestrJednostek();

        // Act
        const karta = await rejestr.otworzKarteJednostki(mpkNadrzednej);

        // Assert
        // Tabela pionu zawiera też jego własną komórkę MPK (TS_05 / TC-24).
        await expect(karta.kolumnaMpkKomorek).toHaveText([...mpkPodrzednychZPliku, mpkNadrzednej]);
      },
    );

    test(
      'TC-70 Brak dostępu do importu dla Użytkownika podstawowego',
      {
        tag: [
          '@TC-70',
          TAGI.priorytet.wysoki,
          TAGI.rodzaj.negatywny,
          TAGI.warstwa.e2e,
          TAGI.kwalifikacja.regresja,
          '@KO-4.3',
          '@KO-4.6',
        ],
        annotation: {
          type: 'założenie',
          description:
            'Import jest zakładką panelu Zarządzanie (`/EWI/Managment`) – brak osobnego adresu ekranu importu. P-04: „informacja o braku uprawnień” = ekran OutSystems InvalidPermissions (dev 20.11.2026).',
        },
      },
      async ({ dashboardRoli }) => {
        // Arrange
        const dashboard = await dashboardRoli(Rola.UzytkownikPodstawowy);
        const page = dashboard.page;
        // Menu wyrenderowane (pozycja dostępna dla roli) – dopiero wtedy brak „Zarządzanie” coś znaczy.
        await expect(dashboard.menu.rejestrJednostek).toBeVisible();
        await expect(dashboard.menu.zarzadzanie).toHaveCount(0);

        // Act
        await page.goto(ADRES_ZARZADZANIA);

        // Assert
        await expect(page).toHaveURL(new RegExp(`/${dane.adresBrakuUprawnien}$`));
        await expect(page.getByText(dane.komunikatBrakuUprawnien)).toBeVisible();
        await expect(page.getByRole('tab', { name: 'Import jednostek', exact: true })).toHaveCount(0);
      },
    );
  },
);

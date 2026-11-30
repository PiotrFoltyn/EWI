import type { Locator } from '@playwright/test';
import type { TabelaJednostek } from '../../src/components/tabela-jednostek.component';
import * as ts12Dane from '../../src/data/json/ts12-weryfikacja-zasilenia-katalogu.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs12 } from '../../src/data/types/import.types';
import { expect, test } from '../../src/fixtures';
import type { DashboardPage } from '../../src/pages/dashboard.page';
import { sciezkaPlikuMigracji } from '../../src/config/pliki-migracji';
import { CZAS_IMPORTU, type ImportJednostekPage, KolumnaHistoriiImportow } from '../../src/pages/import-jednostek.page';
import { KategoriaImportu } from '../../src/pages/raport-importu.page';
import { ADRES_ZARZADZANIA } from '../../src/pages/zarzadzanie.page';

const dane: DaneTs12 = ts12Dane;

// TC-65 – TC-69 – Administrator (import jest w Zarządzanie); TC-70 – Użytkownik podstawowy w osobnym kontekście.
test.use({ rola: Rola.Administrator });

// Migracja (import wzorcowych plików) nadpisuje jednostki dev i trwa minuty – testy pliku sekwencyjnie, żeby importy
// TC-65 i TC-67 nie nakładały się na siebie.
test.describe.configure({ mode: 'default' });

const ZALOZENIE_MIGRACJI = {
  type: 'założenie',
  description:
    'Test sam wykonuje migrację: import wzorcowych plików (Temat 5013 27.10 + MPK_DICT 28.10) z folderu EWI_PLIKI_MIGRACJI_KATALOG. Historia importów dev nie jest stała (24.11.2026: brak wpisu z 13.11 w części przebiegów), więc testy nie polegają na wcześniejszych importach. Import nadpisuje jednostki współdzielonego dev (P-49 – świadoma zgoda zespołu, 24.11.2026).',
};

/**
 * Ścieżki wzorcowych plików migracji – liczone w teście, żeby brak folderu nie blokował listowania pozostałych testów.
 * @returns ścieżki plików Temat 5013 i MPK_DICT
 */
function plikiMigracji(): { temat5013: string; mpkDict: string } {
  return { temat5013: sciezkaPlikuMigracji(dane.plikTemat5013), mpkDict: sciezkaPlikuMigracji(dane.plikMpkDict) };
}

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
          ZALOZENIE_MIGRACJI,
          {
            type: 'założenie',
            description:
              'Kategorie z arkusza („zmigrowane prawidłowo”, „z problemem danych”, „niezmigrowane”) = 5 kafelków raportu EWI (bez konfliktów, z konfliktem między plikami, z problemem danych, nie zaimportowano, zarządzane w EWI).',
          },
          {
            type: 'do analizy',
            description:
              'Oczekiwane 42 111 jednostek = raport EWI (dev 20.11 i 24.11.2026). Arkusz (18.11) zakłada 42 125 (17 350 + 30 + 38 + 24 707, liczone po kolumnie „Kod jednostki MPK”); unia MPK z kolumn JO1–JO3 obu plików: 42 112 – do wyjaśnienia z analitykiem.',
          },
        ],
      },
      async ({ dashboardPage }) => {
        test.setTimeout(CZAS_IMPORTU + 5 * 60_000);

        // Arrange
        const oczekiwanaLiczbaJednostek = dane.tc65.liczbaJednostek;
        const pliki = plikiMigracji();
        const importJednostek = await otworzImport(dashboardPage);
        const migracja = await importJednostek.importuj(pliki);
        await expect(importJednostek.komorka(migracja, KolumnaHistoriiImportow.Status)).toHaveText(
          dane.statusZakonczonegoImportu,
        );

        // Act
        const raport = await importJednostek.otworzRaport(migracja);

        // Assert
        const liczbaJednostek = await raport.liczbaJednostek();
        let sumaKategorii = 0;
        for (const kategoria of Object.values(KategoriaImportu)) {
          sumaKategorii += await raport.licznik(kategoria);
        }
        expect(sumaKategorii, 'suma kategorii = liczba jednostek w raporcie').toBe(liczbaJednostek);
        expect(liczbaJednostek, 'liczba jednostek w raporcie migracji').toBe(oczekiwanaLiczbaJednostek);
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
          ZALOZENIE_MIGRACJI,
          {
            type: 'założenie',
            description:
              'Migracja wzorcowych plików, a potem ponowny import tych samych plików. Wynik sprawdzany w historii importów: 0 dodanych, 0 zmienionych, ta sama liczba jednostek co po migracji.',
          },
        ],
      },
      async ({ dashboardPage }) => {
        test.setTimeout(2 * CZAS_IMPORTU + 5 * 60_000);

        // Arrange
        const pliki = plikiMigracji();
        const importJednostek = await otworzImport(dashboardPage);
        const migracja = await importJednostek.importuj(pliki);
        await expect(importJednostek.komorka(migracja, KolumnaHistoriiImportow.Status)).toHaveText(
          dane.statusZakonczonegoImportu,
        );
        // Liczba odczytana przed ponownym importem – `migracja` wskazuje zawsze najnowszy wiersz historii.
        const jednostekPoMigracji = await importJednostek.liczba(migracja, KolumnaHistoriiImportow.Jednostki);

        // Act
        const ponowny = await importJednostek.importuj(pliki);

        // Assert
        await expect(importJednostek.komorka(ponowny, KolumnaHistoriiImportow.Status)).toHaveText(
          dane.statusZakonczonegoImportu,
        );
        await expect(importJednostek.komorka(ponowny, KolumnaHistoriiImportow.Dodane)).toHaveText('0');
        await expect(importJednostek.komorka(ponowny, KolumnaHistoriiImportow.Zmienione)).toHaveText('0');
        await expect(importJednostek.komorka(ponowny, KolumnaHistoriiImportow.Jednostki)).toHaveText(
          String(jednostekPoMigracji),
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

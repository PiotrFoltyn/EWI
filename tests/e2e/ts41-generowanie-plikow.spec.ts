import { dataIso } from '../../src/components/kalendarz.component';
import { ZAKAZ_WYSYLKI_ZEWNETRZNEJ } from '../../src/data/blokady';
import { dataZaDni } from '../../src/data/builders/zgloszenie.builder';
import * as ts41Dane from '../../src/data/json/ts41-generowanie-plikow.json';
import { Rola } from '../../src/data/rola';
import { TAGI } from '../../src/data/tagi';
import type { DaneTs41 } from '../../src/data/types/raporty.types';
import { expect, test } from '../../src/fixtures';
import { RaportStandardowy } from '../../src/pages/raporty.page';
import { dzisiejszaDataIso } from '../../src/utils/wzorce';

const dane: DaneTs41 = ts41Dane;

test.use({ rola: Rola.Administrator });

// Testy po kolei: plany i pliki są wspólne dla wszystkich użytkowników ekranu „Raporty”.
test.describe.configure({ mode: 'default', timeout: 240_000 });

const ZALOZENIE_PLANOWANIA = {
  type: 'założenie',
  description:
    'Okno „Generowanie pliku” na dev ma „Teraz” i checkbox wysyłki do Alnovy (TS_10). Elementy planowania („Zaplanuj”, data, „Godzina”, zapis planu, „Anuluj plan”, lista „Zaplanowane generowania”) z [FIG] – niezweryfikowane (sesja MCP wygasła 23.11.2026). Wysyłka do Alnovy zawsze odznaczona.',
};

test.describe(
  'TS_41 – Generowanie i planowanie plików dla odbiorców przez Administratora',
  { tag: ['@TS_41', '@BR-RAP-06', '@BR-RAP-09', '@KO-21.4', '@KO-21.5', '@PO-12', '@PO-26'] },
  () => {
    test(
      'TC-290 Generowanie pliku MPK_DICT teraz',
      {
        tag: ['@TC-290', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja],
        annotation: {
          type: 'założenie',
          description:
            'Kolumna „Wygenerowano (data, osoba)” = „RRRR-MM-DD GG:MM · <login>” (dev 23.11.2026). Wysyłka do Alnovy odznaczona (`RaportyPage.generuj`).',
        },
      },
      async ({ dashboardPage }, testInfo) => {
        // Arrange
        const login = await dashboardPage.zalogowanyLogin();
        const raporty = await dashboardPage.otworzRaporty();
        const przedGenerowaniem = await raporty.wygenerowano(RaportStandardowy.MpkDict).innerText();

        // Act
        await raporty.generuj(RaportStandardowy.MpkDict);

        // Assert
        const wygenerowano = raporty.wygenerowano(RaportStandardowy.MpkDict);
        await expect(wygenerowano).not.toHaveText(przedGenerowaniem, { timeout: 180_000 });
        await expect(wygenerowano).toHaveText(new RegExp(`^${dzisiejszaDataIso()} \\d{2}:\\d{2} · ${login}$`));
        const pobranie = await raporty.pobierz(RaportStandardowy.MpkDict);
        await pobranie.saveAs(testInfo.outputPath(pobranie.suggestedFilename()));
        expect(pobranie.suggestedFilename()).toMatch(/\.xlsx$/);
      },
    );

    test(
      'TC-291 Zaplanowanie generowania pliku',
      {
        tag: ['@TC-291', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: [
          ZALOZENIE_PLANOWANIA,
          {
            type: 'założenie',
            description:
              'Wygenerowanie pliku o 07:00 następnego dnia – poza zasięgiem testu (weryfikacja manualna). Po asercjach plan jest anulowany, żeby nie zostawiać go na dev.',
          },
        ],
      },
      async ({ dashboardPage }) => {
        // Arrange
        const jutro = dataZaDni(dane.dniPlanu);
        const raporty = await dashboardPage.otworzRaporty();

        // Act
        await raporty.zaplanuj(RaportStandardowy.ZmianyOzsi, { data: jutro, godzina: dane.godzinaPlanu });

        // Assert
        await expect(raporty.oknoGenerowania).toBeHidden();
        const plan = raporty
          .planyGenerowania(RaportStandardowy.ZmianyOzsi)
          .filter({ hasText: dataIso(jutro) })
          .filter({ hasText: dane.godzinaPlanu });
        await expect(plan).toHaveCount(1);

        // Sprzątanie – plan nie może zostać na współdzielonym dev.
        await raporty.anulujPlan(plan);
      },
    );

    test(
      'TC-292 Anulowanie zaplanowanego generowania',
      {
        tag: ['@TC-292', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e],
        annotation: ZALOZENIE_PLANOWANIA,
      },
      async ({ dashboardPage }) => {
        // Arrange
        const jutro = dataZaDni(dane.dniPlanu);
        const raporty = await dashboardPage.otworzRaporty();
        await raporty.zaplanuj(RaportStandardowy.ZmianyOzsi, { data: jutro, godzina: dane.godzinaPlanu });
        const plan = raporty
          .planyGenerowania(RaportStandardowy.ZmianyOzsi)
          .filter({ hasText: dataIso(jutro) })
          .filter({ hasText: dane.godzinaPlanu });
        await expect(plan).toHaveCount(1);

        // Act
        await raporty.anulujPlan(plan);

        // Assert
        const poOdswiezeniu = await dashboardPage.otworzRaporty();
        await expect(
          poOdswiezeniu
            .planyGenerowania(RaportStandardowy.ZmianyOzsi)
            .filter({ hasText: dataIso(jutro) })
            .filter({ hasText: dane.godzinaPlanu }),
        ).toHaveCount(0);
      },
    );

    test(
      'TC-293 Zaplanowanie bez godziny',
      {
        tag: ['@TC-293', TAGI.priorytet.niski, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e],
        annotation: ZALOZENIE_PLANOWANIA,
      },
      async ({ dashboardPage }) => {
        // Arrange
        const raporty = await dashboardPage.otworzRaporty();

        // Act
        await raporty.zaplanuj(RaportStandardowy.ZmianyOzsi, { data: dataZaDni(dane.dniPlanu) });

        // Assert
        await expect(raporty.oknoGenerowania).toBeVisible();
        await expect(
          raporty.oknoGenerowania.getByText(new RegExp(dane.wzorceKomunikatow.godzinaWymagana, 'i')).first(),
        ).toBeVisible();
      },
    );

    test(
      'TC-294 Zaplanowanie z datą w przeszłości',
      {
        tag: ['@TC-294', TAGI.priorytet.niski, TAGI.rodzaj.negatywny, TAGI.warstwa.e2e, '@P-48'],
        annotation: [
          ZALOZENIE_PLANOWANIA,
          {
            type: 'założenie',
            description:
              'Niedozwolona data: kalendarz blokuje dni wsteczne (przycisk dnia nieaktywny) albo zapis kończy się komunikatem – oba warianty akceptowane, plan nie może powstać.',
          },
        ],
      },
      async ({ dashboardPage }) => {
        // Arrange
        const wczoraj = dataZaDni(dane.dniPlanuWPrzeszlosci);
        const raporty = await dashboardPage.otworzRaporty();

        // Act
        await raporty.zaplanuj(RaportStandardowy.ZmianyOzsi, { data: wczoraj, godzina: dane.godzinaPlanu });

        // Assert
        // Ponowne otwarcie ekranu – stan z serwera, nie tylko zamknięte okno.
        const poProbie = await dashboardPage.otworzRaporty();
        await expect(poProbie.tytulStatystyk).toBeVisible();
        await expect(
          poProbie.planyGenerowania(RaportStandardowy.ZmianyOzsi).filter({ hasText: dataIso(wczoraj) }),
        ).toHaveCount(0);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-295 Wysyłka pliku na skrzynkę Alnovy',
      { tag: ['@TC-295', TAGI.priorytet.wysoki, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, TAGI.kwalifikacja.regresja] },
      () => {
        test.fixme(true, ZAKAZ_WYSYLKI_ZEWNETRZNEJ);
      },
    );

    // eslint-disable-next-line playwright/expect-expect -- przypadek zablokowany (fixme), bez kroków do automatyzacji
    test(
      'TC-296 Raport ad hoc administratora z rozszerzonymi filtrami',
      { tag: ['@TC-296', TAGI.priorytet.sredni, TAGI.rodzaj.pozytywny, TAGI.warstwa.e2e, '@PO-26'] },
      () => {
        test.fixme(
          true,
          'Dev 23.11.2026: raport ad hoc ma filtry „Nazwa pełna”, „PS”, „MPK”, „O-ZSI” i daty obowiązywania – brak filtrów typu, statusu i regionu.',
        );
      },
    );
  },
);

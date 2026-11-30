import { expect, type Locator, type Page } from '@playwright/test';
import { basename } from 'node:path';
import { BasePage } from './base.page';
import { RaportImportuPage } from './raport-importu.page';

/**
 * Maksymalny czas wgrania jednego pliku do pola (MPK_DICT 11,8 MB – ponad minutę na dev, 24.11.2026).
 */
const CZAS_WGRYWANIA_PLIKU = 180_000;

/**
 * Maksymalny czas importu wzorcowych plików (ok. 42 tys. jednostek; dev 24.11.2026: 25% po ok. 1 min).
 * TODO [ZAŁOŻENIE]: skalibrować po pierwszym pełnym przebiegu TC-65.
 */
export const CZAS_IMPORTU = 20 * 60_000;

/** Kolumny siatki „Historia importów” (pozycja komórki – komórki nie mają nazw dostępności). */
export enum KolumnaHistoriiImportow {
  Wgrano = 0,
  Przez = 1,
  Pliki = 2,
  Status = 3,
  Jednostki = 4,
  Dodane = 5,
  Zmienione = 6,
  Niezmigrowane = 7,
  ZKolizja = 8,
  ZarzadzaneWEwi = 9,
}

/**
 * Zakładka „Import jednostek” panelu Zarządzanie (`/EWI/Managment`, tylko Administrator): formularz nowego importu
 * (pliki Temat 5013 i MPK_DICT) i „Historia importów” z liczbami jednostek oraz linkami „Raport ›”.
 */
export class ImportJednostekPage extends BasePage {
  readonly panel: Locator;
  readonly przyciskImportuj: Locator;
  /** Wiersze siatki „Historia importów” (najnowszy import na górze, bez nagłówka). */
  readonly wierszeHistorii: Locator;
  /**
   * Pola plików („Plik Temat 5013 (PAJOJO.DAT) *”, „Plik MPK_DICT *”) – ukryte `input[type=file]` w kontenerze etykiety
   * (jak załącznik formularza zgłoszenia). TODO [ZAŁOŻENIE]: `data-testid` – układ niezweryfikowany na dev.
   */
  readonly polePlikuTemat5013: Locator;
  readonly polePlikuMpkDict: Locator;
  /** Pasek postępu „Import w toku” – widoczny od „Importuj” do zakończenia importu w tle. */
  readonly postepImportu: Locator;
  private readonly kartaPlikuTemat5013: Locator;
  private readonly kartaPlikuMpkDict: Locator;

  /**
   * @param page - strona z otwartą zakładką „Import jednostek”
   */
  constructor(page: Page) {
    super(page);
    this.panel = page.getByRole('tabpanel', { name: 'Import jednostek' });
    this.przyciskImportuj = this.panel.getByRole('button', { name: /^Importuj/ });
    this.wierszeHistorii = this.panel
      .getByRole('grid')
      .filter({ has: page.getByRole('columnheader', { name: 'Wgrano' }) })
      .getByRole('row')
      .filter({ has: page.getByRole('gridcell') });
    // Karta pola pliku = najgłębszy kontener z etykietą i polem (bez roli dostępności).
    const kartaPliku = (etykieta: RegExp): Locator =>
      this.panel
        .locator('div')
        .filter({ has: page.getByText(etykieta) })
        .filter({ has: page.locator('input[type=file]') })
        .last();
    this.kartaPlikuTemat5013 = kartaPliku(/^Plik Temat 5013/);
    this.kartaPlikuMpkDict = kartaPliku(/^Plik MPK_DICT/);
    this.polePlikuTemat5013 = this.kartaPlikuTemat5013.locator('input[type=file]');
    this.polePlikuMpkDict = this.kartaPlikuMpkDict.locator('input[type=file]');
    this.postepImportu = this.panel.getByRole('progressbar');
  }

  /**
   * Importuje pliki (migracja): wgrywa je po kolei, klika „Importuj”, czeka na koniec importu w tle (pasek „Import
   * w toku” z krokami Czytanie → Walidacja → Zapis jednostek → Raport → Zakończenie) i przeładowuje zakładkę, żeby
   * historia pokazała nowy wiersz. Import nadpisuje jednostki środowiska (P-49).
   * @param pliki - ścieżki plików Temat 5013 i MPK_DICT
   * @returns wiersz „Historii importów” nowego importu (najnowszy)
   */
  async importuj(pliki: { temat5013: string; mpkDict: string }): Promise<Locator> {
    // Nowy import rozpoznajemy po zmianie najnowszego wiersza (inna data „Wgrano”).
    const najnowszyPrzed = (await this.wierszeHistorii.first().textContent()) ?? '';
    await this.wgrajPlik(this.kartaPlikuTemat5013, pliki.temat5013);
    await this.wgrajPlik(this.kartaPlikuMpkDict, pliki.mpkDict);
    await expect(this.przyciskImportuj).toBeEnabled();
    await this.przyciskImportuj.click();
    await expect(this.postepImportu).toBeVisible();
    await expect(this.postepImportu).toBeHidden({ timeout: CZAS_IMPORTU });
    // TODO [ZAŁOŻENIE]: nie wiadomo, czy historia odświeża się sama po imporcie – przeładowanie zakładki to gwarantuje.
    await this.page.reload();
    await this.page.getByRole('tab', { name: 'Import jednostek', exact: true }).click();
    await this.expectLoaded();
    const nowyImport = this.wierszeHistorii.first();
    await expect(nowyImport).not.toHaveText(najnowszyPrzed);
    return nowyImport;
  }

  /**
   * Wskazuje plik w polu i czeka, aż aplikacja go wgra (nazwa pliku i link „Wyczyść” w karcie pola). Pliki trzeba
   * wgrywać po kolei – plik wskazany w trakcie wgrywania poprzedniego jest pomijany (dev 24.11.2026).
   * @param karta - karta pola pliku
   * @param sciezka - ścieżka pliku
   */
  private async wgrajPlik(karta: Locator, sciezka: string): Promise<void> {
    await karta.locator('input[type=file]').setInputFiles(sciezka);
    await expect(karta.getByRole('link', { name: 'Wyczyść', exact: true })).toBeVisible({
      timeout: CZAS_WGRYWANIA_PLIKU,
    });
    await expect(karta).toContainText(basename(sciezka));
  }

  /**
   * Wskazuje pliki importu (pominięty plik zostaje niewskazany). Nie uruchamia importu.
   * @param pliki - ścieżki plików Temat 5013 i MPK_DICT
   */
  async wskazPliki(pliki: { temat5013?: string; mpkDict?: string }): Promise<void> {
    if (pliki.temat5013) {
      await this.polePlikuTemat5013.setInputFiles(pliki.temat5013);
    }
    if (pliki.mpkDict) {
      await this.polePlikuMpkDict.setInputFiles(pliki.mpkDict);
    }
  }

  /**
   * Komunikat panelu importu o treści pasującej do wzorca (bez rozróżniania wielkości liter) – treści walidacji
   * plików nieustalone (P-04), dlatego fragment. Obejmuje też komunikat platformy (`.feedback-message`).
   * @param wzorzec - wzorzec treści
   * @returns lokator pierwszego widocznego komunikatu
   */
  komunikatZWzorcem(wzorzec: string): Locator {
    return this.panel
      .getByText(new RegExp(wzorzec, 'i'))
      .or(this.page.locator('.feedback-message').filter({ hasText: new RegExp(wzorzec, 'i') }))
      .filter({ visible: true })
      .first();
  }

  /**
   * Próbuje uruchomić import („Importuj”) bez czekania na wynik – do testów walidacji. Zablokowany przycisk (np. bez
   * obu plików) też jest poprawną reakcją aplikacji – wtedy nie klika, test sprawdza brak nowego importu.
   */
  async sprobujImportowac(): Promise<void> {
    if (await this.przyciskImportuj.isEnabled()) {
      await this.przyciskImportuj.click();
    }
  }

  /** Zakładka jest gotowa, gdy widać formularz importu i wczytaną historię importów. */
  override async expectLoaded(): Promise<void> {
    await expect(this.page).toHaveTitle('Zarządzanie');
    await this.poPrzejsciuEkranu();
    await expect(this.przyciskImportuj).toBeVisible();
    await expect(this.wierszeHistorii.first()).toBeVisible();
  }

  /**
   * Najnowszy import podanej pary plików (kolumna „Pliki” zawiera obie nazwy).
   * @param plikTemat5013 - nazwa pliku Temat 5013 (z rozszerzeniem)
   * @param plikMpkDict - nazwa pliku MPK_DICT (z rozszerzeniem)
   * @returns lokator wiersza historii
   */
  wierszImportu(plikTemat5013: string, plikMpkDict: string): Locator {
    return this.wierszeHistorii.filter({ hasText: plikTemat5013 }).filter({ hasText: plikMpkDict }).first();
  }

  /**
   * Wiersz historii bezpośrednio pod podanym – import wykonany wcześniej (historia jest od najnowszego).
   * XPath rodzeństwa: wiersze siatki nie mają numerów ani nazw, a pozycja wiersza zależy od liczby importów.
   * @param wiersz - wiersz z `wierszeHistorii`
   * @returns lokator wiersza poprzedniego importu
   */
  wierszPoprzedniegoImportu(wiersz: Locator): Locator {
    return wiersz.locator('xpath=following-sibling::*[1]');
  }

  /**
   * Komórka kolumny w wierszu historii.
   * @param wiersz - wiersz z `wierszeHistorii`
   * @param kolumna - kolumna z `KolumnaHistoriiImportow`
   * @returns lokator komórki
   */
  komorka(wiersz: Locator, kolumna: KolumnaHistoriiImportow): Locator {
    return wiersz.getByRole('gridcell').nth(kolumna);
  }

  /**
   * Odczytuje liczbę z komórki historii – do porównania z innym wierszem (asercje na lokatorach w testach).
   * @param wiersz - wiersz z `wierszeHistorii`
   * @param kolumna - kolumna liczbowa (Jednostki, Dodane, Zmienione…)
   * @returns wartość komórki
   */
  async liczba(wiersz: Locator, kolumna: KolumnaHistoriiImportow): Promise<number> {
    return Number((await this.komorka(wiersz, kolumna).innerText()).replace(/\D/g, ''));
  }

  /**
   * Otwiera raport importu z wiersza historii („Raport ›”).
   * @param wiersz - wiersz z `wierszeHistorii`
   * @returns załadowany raport importu
   */
  async otworzRaport(wiersz: Locator): Promise<RaportImportuPage> {
    await wiersz.getByRole('link', { name: 'Raport ›' }).click();
    const raport = new RaportImportuPage(this.page);
    await raport.expectLoaded();
    return raport;
  }
}

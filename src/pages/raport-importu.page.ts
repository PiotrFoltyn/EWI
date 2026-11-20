import { expect, type Locator, type Page } from '@playwright/test';
import { escapujRegex } from '../utils/wzorce';
import { BasePage } from './base.page';

/** Kategorie raportu importu – kafelki-linki z licznikiem (tekst jak w aplikacji). */
export enum KategoriaImportu {
  BezKonfliktow = 'Zaimportowano bez konfliktów',
  ZKonfliktemMiedzyPlikami = 'Zaimportowano z konfliktem między plikami',
  ZProblememDanych = 'Zaimportowano z problemem danych',
  NieZaimportowano = 'Nie zaimportowano',
  ZarzadzaneWEwi = 'Zarządzane w EWI',
}

/**
 * Liczba z tekstu EWI z separatorem tysięcy („39,134”, „42 111”).
 * @param tekst - tekst liczby
 * @returns wartość liczbowa
 */
function liczbaZTekstu(tekst: string): number {
  return Number(tekst.replace(/[^\d]/g, ''));
}

/**
 * Raport importu (zakładka „Import jednostek” → „Raport ›”): nagłówek z datą, podtytuł „<pliki> · N jednostek”,
 * kafelki kategorii z licznikami i siatka jednostek z kategorią i problemami.
 */
export class RaportImportuPage extends BasePage {
  readonly panel: Locator;
  /** Nagłówek „Raport importu z <data godzina>”. */
  readonly naglowek: Locator;
  /** Podtytuł „<plik Temat 5013> + <plik MPK_DICT> · N jednostek”. */
  readonly podtytul: Locator;
  readonly linkWrocDoImportow: Locator;

  /**
   * @param page - strona z otwartym raportem importu
   */
  constructor(page: Page) {
    super(page);
    this.panel = page.getByRole('tabpanel', { name: 'Import jednostek' });
    this.naglowek = this.panel.getByText(/^Raport importu z /);
    this.podtytul = this.panel.getByText(/· [\d\s,]+ jednost/);
    this.linkWrocDoImportow = this.panel.getByRole('link', { name: '‹ Wróć do importów' });
  }

  /** Raport jest gotowy, gdy widać nagłówek i kafelki kategorii. */
  override async expectLoaded(): Promise<void> {
    await this.poPrzejsciuEkranu();
    await expect(this.linkWrocDoImportow).toBeVisible();
    await expect(this.naglowek).toBeVisible();
    await expect(this.kategoria(KategoriaImportu.BezKonfliktow)).toBeVisible();
  }

  /**
   * Kafelek-link kategorii (np. „39,134 <ikona> Zaimportowano bez konfliktów”).
   * @param kategoria - kategoria z `KategoriaImportu`
   * @returns lokator kafelka
   */
  kategoria(kategoria: KategoriaImportu): Locator {
    // Między licznikiem a nazwą jest znak ikony (font ikon), więc wzorzec pomija znaki między nimi.
    return this.panel.getByRole('link', { name: new RegExp(`^[\\d,\\s]+.*${escapujRegex(kategoria)}`) });
  }

  /**
   * Odczytuje liczbę jednostek z podtytułu („· 42111 jednostek”).
   * @returns liczba jednostek w raporcie
   */
  async liczbaJednostek(): Promise<number> {
    const tekst = await this.podtytul.innerText();
    const dopasowanie = /·\s*([\d\s,]+)\s*jednost/.exec(tekst);
    if (!dopasowanie?.[1]) {
      throw new Error(`Brak liczby jednostek w podtytule raportu: ${tekst}`);
    }
    return liczbaZTekstu(dopasowanie[1]);
  }

  /**
   * Odczytuje licznik kategorii.
   * @param kategoria - kategoria z `KategoriaImportu`
   * @returns liczba jednostek w kategorii
   */
  async licznik(kategoria: KategoriaImportu): Promise<number> {
    const tekst = await this.kategoria(kategoria).innerText();
    return liczbaZTekstu(tekst.split(kategoria)[0] ?? '');
  }
}

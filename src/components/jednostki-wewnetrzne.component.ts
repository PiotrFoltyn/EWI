import { expect, type Locator, type Page } from '@playwright/test';

/** Odpowiedź na pytanie o wydzielenie wewnętrznych biur/zespołów (formularz utworzenia KOC i SJO). */
export enum OdpowiedzJednostekWewnetrznych {
  Tak = 'Tak',
  Nie = 'Nie',
  BrakDanych = 'Brak danych na obecnym etapie',
}

/** Wariant odpowiedzi „Tak” – kiedy zgłaszający podaje dane jednostek wewnętrznych. */
export enum WariantJednostekWewnetrznych {
  DodajeTeraz = 'Tak – dodaję teraz',
  DodamPozniej = 'Nie – dodam później',
}

/**
 * Sekcja jednostek wewnętrznych formularza utworzenia KOC / SJO.
 * TODO [ZAŁOŻENIE]: etykiety z przypadków TS_29 / TS_30 i [FIG] – niezweryfikowane na dev (brak konta
 * „Zgłaszający KOC/SJO/Pion”, 23.11.2026). Kontener jednostki wewnętrznej przyjęty po nagłówku
 * „Jednostka wewnętrzna <n>” – do potwierdzenia na żywej aplikacji (Playwright MCP) i ewentualnego `data-testid`.
 */
export class JednostkiWewnetrzneComponent {
  /** Grupa odpowiedzi na pytanie „Czy w nowej jednostce mają być wydzielone wewnętrzne biura/zespoły?”. */
  readonly pytanie: Locator;
  readonly przyciskDodajKolejna: Locator;
  /** Nagłówki dodanych jednostek wewnętrznych („Jednostka wewnętrzna <n>”) – po jednym na jednostkę. */
  readonly jednostki: Locator;
  /** Informacja, że jednostki wewnętrzne zostaną zgłoszone później (wariant „Nie – dodam później”). */
  readonly informacjaDodamPozniej: Locator;

  /**
   * @param page - strona z formularzem utworzenia KOC lub SJO
   */
  constructor(private readonly page: Page) {
    const main = page.getByRole('main');
    this.pytanie = main.getByRole('radiogroup', {
      name: /Czy w nowej jednostce mają być wydzielone wewnętrzne biura\/zespoły\?/,
    });
    this.przyciskDodajKolejna = main.getByRole('button', { name: 'Dodaj kolejną' });
    // Jeden nagłówek na jednostkę – liczba nagłówków = liczba dodanych jednostek.
    this.jednostki = main.getByText(/^Jednostka wewnętrzna \d+$/);
    this.informacjaDodamPozniej = main.getByText(/zgłoszone później/i);
  }

  /**
   * Odpowiada na pytanie o jednostki wewnętrzne.
   * @param odpowiedz - odpowiedź z `OdpowiedzJednostekWewnetrznych`
   */
  async odpowiedz(odpowiedz: OdpowiedzJednostekWewnetrznych): Promise<void> {
    await this.pytanie.getByRole('radio', { name: odpowiedz, exact: true }).check();
  }

  /**
   * Wybiera wariant odpowiedzi „Tak” (dodaję teraz / dodam później).
   * @param wariant - wariant z `WariantJednostekWewnetrznych`
   */
  async wybierzWariant(wariant: WariantJednostekWewnetrznych): Promise<void> {
    await this.page.getByRole('main').getByRole('radio', { name: wariant, exact: true }).check();
  }

  /**
   * Kontener n-tej jednostki wewnętrznej (od 1, jak w nagłówku „Jednostka wewnętrzna <n>”).
   * @param numer - numer jednostki
   * @returns lokator kontenera
   */
  jednostka(numer: number): Locator {
    return this.page
      .getByRole('main')
      .locator('div')
      .filter({ has: this.page.getByText(`Jednostka wewnętrzna ${numer}`, { exact: true }) })
      .last();
  }

  /**
   * Pole „Nazwa pełna” jednostki wewnętrznej.
   * @param numer - numer jednostki (od 1)
   * @returns lokator pola
   */
  nazwaPelna(numer: number): Locator {
    return this.jednostka(numer).getByRole('textbox', { name: /^Nazwa pełna/ });
  }

  /**
   * Uzupełnia dane jednostki wewnętrznej: nazwa pełna i ta sama odpowiedź Tak / Nie na pytania o własny PS,
   * MPK kosztowy, O-ZSI i jednostkę statystyczną.
   * @param numer - numer jednostki (od 1)
   * @param nazwaPelna - nazwa pełna jednostki wewnętrznej (pusty tekst = pole pozostaje puste)
   * @param odpowiedz - odpowiedź na wszystkie pytania jednostki (domyślnie „Nie”)
   */
  async wypelnij(numer: number, nazwaPelna: string, odpowiedz: 'Tak' | 'Nie' = 'Nie'): Promise<void> {
    await this.nazwaPelna(numer).fill(nazwaPelna);
    const grupy = this.jednostka(numer).getByRole('radiogroup');
    for (let i = 0; i < (await grupy.count()); i++) {
      await grupy.nth(i).getByRole('radio', { name: odpowiedz, exact: true }).check();
    }
  }

  /** Dodaje kolejną jednostkę wewnętrzną i czeka na jej kontener. */
  async dodajKolejna(): Promise<void> {
    const przed = await this.jednostki.count();
    await this.przyciskDodajKolejna.click();
    await expect(this.jednostki).toHaveCount(przed + 1);
  }

  /**
   * Usuwa jednostkę wewnętrzną przyciskiem „Usuń” i czeka na zmniejszenie listy.
   * @param numer - numer jednostki (od 1)
   */
  async usun(numer: number): Promise<void> {
    const przed = await this.jednostki.count();
    await this.jednostka(numer).getByRole('button', { name: 'Usuń', exact: true }).click();
    await expect(this.jednostki).toHaveCount(przed - 1);
  }
}

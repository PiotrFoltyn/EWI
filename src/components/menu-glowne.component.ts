import { expect, type Locator, type Page } from '@playwright/test';

/** Górne menu aplikacji widoczne po zalogowaniu (pozycje zależą od roli). */
export class MenuGlowne {
  readonly listaZadan: Locator;
  readonly rejestrJednostek: Locator;
  readonly raporty: Locator;
  readonly zarzadzanie: Locator;
  readonly wyloguj: Locator;
  /** Wszystkie pozycje menu – do sprawdzenia pełnego układu menu roli. */
  readonly pozycje: Locator;
  /**
   * Pasek nagłówka z danymi zalogowanego użytkownika (login i rola, np. „EWI_Admin Administrator (BRS)”).
   * To cała nawigacja – login i rola nie mają osobnych ról dostępności; sprawdzaj `toContainText`.
   */
  readonly pasekUzytkownika: Locator;
  private readonly menu: Locator;

  /**
   * @param page - strona z zalogowanym użytkownikiem
   */
  constructor(page: Page) {
    const menu = page.getByRole('navigation', { name: 'Main navigation' });
    this.menu = menu;
    this.listaZadan = menu.getByRole('menuitem', { name: 'Lista zadań' });
    this.rejestrJednostek = menu.getByRole('menuitem', { name: 'Rejestr jednostek' });
    this.raporty = menu.getByRole('menuitem', { name: 'Raporty' });
    this.zarzadzanie = menu.getByRole('menuitem', { name: 'Zarządzanie' });
    this.wyloguj = menu.getByRole('link', { name: 'Wyloguj' });
    this.pozycje = menu.getByRole('menuitem');
    this.pasekUzytkownika = menu;
  }

  /** Klika „Wyloguj” i czeka, aż pasek zalogowanego użytkownika zniknie (aplikacja wraca do ekranu logowania). */
  async wylogujSie(): Promise<void> {
    await this.wyloguj.click();
    await expect(this.wyloguj).toBeHidden();
  }

  /**
   * Pozycja menu po nazwie – do sprawdzania układu menu danymi z .json.
   * @param nazwa - nazwa pozycji dokładnie jak w menu (np. „Rejestr jednostek”)
   * @returns lokator pozycji menu
   */
  pozycja(nazwa: string): Locator {
    return this.menu.getByRole('menuitem', { name: nazwa, exact: true });
  }
}

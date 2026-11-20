import { expect, type Locator } from '@playwright/test';
import { escapujRegex } from '../utils/wzorce';
import { BasePage } from './base.page';
import { RaportyPage } from './raporty.page';
import { RejestrJednostekPage } from './rejestr-jednostek.page';
import { ZarzadzaniePage } from './zarzadzanie.page';
import type { UstawieniaFiltrow } from '../components/panel-filtrow.component';
import { EtykietaPola } from './karta-jednostki.page';
import type { PodgladZgloszeniaPage } from './podglad-zgloszenia.page';
import { PoleZmiany, type RodzajZgloszenia, ZgloszeniePage } from './zgloszenie.page';

/** Kafelki-linki zgłoszeń na dashboardzie – kliknięcie filtruje kolejkę „Zgłoszenia do obsługi”. */
export enum KafelekZgloszen {
  DoPrzejecia = 'Do przejęcia',
  WRealizacji = 'W realizacji',
  CzekaNaSap = 'Czeka na SAP',
}

/** Kolumny siatek zgłoszeń dashboardu („Zgłoszenia do obsługi”, „Moje zgłoszenia”). */
export enum KolumnaKolejki {
  Status = 0,
  NazwaPelna = 1,
  NazwaKrotka = 2,
  RodzajZgloszenia = 3,
  TypJednostki = 4,
  Zglaszajacy = 5,
  CzasObslugi = 6,
  DataZgloszenia = 7,
  DataObowiazywania = 8,
  Akcja = 9,
}

/** Kafelki informacyjne o jednostkach (bez akcji) – licznik i opis pomocniczy. */
export enum KafelekJednostek {
  ZmianyZDataPrzyszla = 'Zmiany z datą przyszłą',
  JednostkiTestowe = 'Jednostki testowe',
  OddzialyWLikwidacji = 'Oddziały w likwidacji',
}

/**
 * Dashboard – ekran startowy po zalogowaniu (`/EWI/` i `/EWI/Dashboard`, w menu „Lista zadań”; zawartość zależy od roli).
 * Administrator widzi powitanie, kafelki zgłoszeń i jednostek, kolejkę „Zgłoszenia do obsługi” i „Moje zgłoszenia”.
 */
export class DashboardPage extends BasePage {
  /** Powitanie „Dzień dobry, <login>” z opisem ekranu. */
  get powitanie(): Locator {
    return this.page.getByRole('main').getByText(/^Dzień dobry,/);
  }

  /**
   * Login zalogowanego użytkownika z powitania „Dzień dobry, <login>” – do porównań z kolumnami „Zgłaszający”
   * i „Obsługuje” (bez czytania `.env`).
   * @returns login użytkownika
   */
  async zalogowanyLogin(): Promise<string> {
    const tekst = await this.powitanie.innerText();
    const dopasowanie = /^Dzień dobry,\s*(\S+)/.exec(tekst);
    if (!dopasowanie?.[1]) {
      throw new Error(`Brak loginu w powitaniu: ${tekst}`);
    }
    return dopasowanie[1];
  }

  /**
   * Wiersz kolejki „Zgłoszenia do obsługi” zawierający tekst (np. unikalną nową nazwę ze zgłoszenia).
   * @param tekst - tekst identyfikujący zgłoszenie
   * @returns lokator wiersza
   */
  wierszKolejki(tekst: string): Locator {
    return this.wierszeKolejki.filter({ hasText: tekst });
  }

  /**
   * Komórka kolumny w wierszu kolejki (komórki nie mają nazw dostępności – pozycja kolumny).
   * @param wiersz - wiersz z `wierszKolejki`
   * @param kolumna - kolumna z `KolumnaKolejki`
   * @returns lokator komórki
   */
  komorkaKolejki(wiersz: Locator, kolumna: KolumnaKolejki): Locator {
    return wiersz.getByRole('gridcell').nth(kolumna);
  }

  /**
   * Przejmuje zgłoszenie akcją „Przejmij” w wierszu kolejki; czeka, aż akcja zniknie z wiersza
   * (wiersz przechodzi w „W realizacji” albo aplikacja otwiera podgląd).
   * @param wiersz - wiersz z `wierszKolejki`
   */
  async przejmijZKolejki(wiersz: Locator): Promise<void> {
    const przejmij = wiersz.getByRole('link', { name: 'Przejmij', exact: true });
    await przejmij.click();
    await expect(przejmij).toHaveCount(0);
  }

  /**
   * Ustawia filtry kolejki „Zgłoszenia do obsługi” (panel „Filtry”) i zatwierdza je „Zapisz zmiany”.
   * @param filtry - status (lista wielokrotnego wyboru) i rodzaj zgłoszenia – tekst opcji jak w aplikacji
   */
  async filtrujKolejke(filtry: { status: string; rodzaj: string }): Promise<void> {
    await this.sekcja('Zgłoszenia do obsługi').getByRole('link', { name: 'Filtry', exact: true }).click();
    const panel = this.page.getByRole('complementary').filter({ visible: true });
    const zapisz = panel.getByRole('button', { name: 'Zapisz zmiany' });
    await expect(zapisz).toBeVisible();
    // Listy panelu nie mają nazw dostępności – lista rodzaju to jedyna z opcją „Wybierz rodzaj zgłoszenia”.
    await panel
      .getByRole('combobox')
      .filter({ has: this.page.getByRole('option', { name: 'Wybierz rodzaj zgłoszenia' }) })
      .selectOption(filtry.rodzaj);
    await panel.getByRole('combobox', { name: 'Select one or more options' }).click();
    await this.page.getByRole('option', { name: filtry.status, exact: true }).filter({ visible: true }).click();
    await zapisz.click();
    await expect(zapisz).toBeHidden();
  }

  /**
   * Zgłasza zmianę nazwy długiej pierwszej wolnej jednostki (Rejestr z filtrami → karta → „Zgłoś zmianę” → wysłanie).
   * Przygotowanie zgłoszenia „Zarejestrowane” do scenariuszy obsługi i ograniczeń.
   * @param filtry - filtry Rejestru (np. aktywna jednostka techniczna)
   * @param nazwaDluga - nowa, unikalna nazwa długa (builder)
   * @param uzasadnienie - uzasadnienie zgłoszenia (builder)
   * @param dataOd - data „Zmiana obowiązuje od”
   * @returns MPK jednostki, adres i podgląd wysłanego zgłoszenia
   */
  async zglosZmianeNazwyDlugiejWolnejJednostki(
    filtry: UstawieniaFiltrow,
    nazwaDluga: string,
    uzasadnienie: string,
    dataOd: Date,
  ): Promise<{ mpk: string; podglad: PodgladZgloszeniaPage }> {
    const rejestr = await this.otworzRejestrJednostek();
    const karta = await rejestr.otworzKarteBezOtwartegoZgloszenia(filtry);
    const mpk = (await karta.pole(EtykietaPola.MpkGlowny).innerText()).trim();
    const formularz = await karta.zglosZmiane();
    await formularz.zmien(PoleZmiany.NazwaDluga, nazwaDluga);
    await formularz.kalendarz.ustaw(dataOd);
    const podglad = await formularz.wyslij(uzasadnienie);
    return { mpk, podglad };
  }

  /**
   * Sekcja ekranu po tytule („Zgłoszenia do obsługi”, „Moje zgłoszenia”).
   * Sekcje nie mają roli ani nagłówka w dostępności – kontener `.margin-bottom-l` (klasa motywu OutSystems UI,
   * nie generowane ID) zawężony tytułem; obie sekcje mają siatki o tych samych kolumnach.
   * @param tytul - tytuł sekcji dokładnie jak na ekranie
   * @returns lokator kontenera sekcji
   */
  sekcja(tytul: string): Locator {
    return this.page.getByRole('main').locator('.margin-bottom-l').filter({ hasText: tytul });
  }

  /**
   * Tytuł sekcji – tekst na ekranie (do sprawdzenia układu).
   * @param tytul - tytuł sekcji dokładnie jak na ekranie
   * @returns lokator tytułu
   */
  tytulSekcji(tytul: string): Locator {
    return this.page.getByRole('main').getByText(tytul, { exact: true });
  }

  /** Wiersze siatki sekcji „Zgłoszenia do obsługi” (bez nagłówka i bez „Moje zgłoszenia”). */
  get wierszeZgloszenDoObslugi(): Locator {
    return this.sekcja('Zgłoszenia do obsługi')
      .getByRole('row')
      .filter({ has: this.page.getByRole('gridcell') });
  }

  /** Komunikat pustej kolejki „Zgłoszenia do obsługi” (np. po filtrze kafelka z licznikiem 0). */
  get komunikatBrakuZgloszen(): Locator {
    return this.sekcja('Zgłoszenia do obsługi').getByText(/^Brak zgłoszeń/);
  }

  /** Wskaźnik ładowania siatek („Ładowanie…”) – znika po wczytaniu kolejek. */
  get ladowanie(): Locator {
    return this.page.getByRole('main').getByText('Ładowanie…');
  }

  /**
   * Kafelek-link zgłoszeń (np. „Do przejęcia 3 Najdłużej: 0 dni · średnio: 0 dni”).
   * @param kafelek - kafelek z `KafelekZgloszen`
   * @returns lokator linku kafelka
   */
  kafelekZgloszen(kafelek: KafelekZgloszen): Locator {
    return this.page.getByRole('main').getByRole('link', { name: new RegExp(`^${escapujRegex(kafelek)} \\d+`) });
  }

  /**
   * Kafelek dashboardu (zgłoszeń lub jednostek) z tytułem, licznikiem i opisem pomocniczym.
   * Kafelki jednostek nie mają roli – kontener `.columns-item` (kolumna siatki OutSystems UI, nie generowane ID).
   * @param kafelek - kafelek z `KafelekZgloszen` lub `KafelekJednostek`
   * @returns lokator kafelka
   */
  kafelek(kafelek: KafelekZgloszen | KafelekJednostek): Locator {
    return this.page
      .getByRole('main')
      .locator('.columns-item')
      .filter({ hasText: new RegExp(`^\\s*${escapujRegex(kafelek)}\\s*\\d+`) });
  }

  /**
   * Odczytuje licznik kafelka (liczbę po tytule). Do zapamiętania stanu w Arrange – asercje na lokatorach.
   * @param kafelek - kafelek zgłoszeń lub jednostek
   * @returns wartość licznika
   */
  async licznikKafelka(kafelek: KafelekZgloszen | KafelekJednostek): Promise<number> {
    const tekst = await this.kafelek(kafelek).innerText();
    const dopasowanie = new RegExp(`${escapujRegex(kafelek)}\\s*(\\d+)`).exec(tekst);
    if (!dopasowanie) {
      throw new Error(`Brak licznika kafelka „${kafelek}” w tekście: ${tekst}`);
    }
    return Number(dopasowanie[1]);
  }

  /**
   * Czeka na wczytanie obu kolejek dashboardu (znika „Ładowanie…”).
   */
  async poWczytaniuKolejek(): Promise<void> {
    await expect(this.ladowanie).toHaveCount(0, { timeout: 30_000 });
  }

  /**
   * Klika kafelek zgłoszeń – kolejka „Zgłoszenia do obsługi” pokazuje zgłoszenia o danym stanie.
   * Nie czeka na wynik – test sprawdza wiersze lub komunikat pustej listy.
   * @param kafelek - kafelek z `KafelekZgloszen`
   */
  async pokazZgloszenia(kafelek: KafelekZgloszen): Promise<void> {
    await this.kafelekZgloszen(kafelek).click();
  }

  /**
   * Przechodzi na dashboard z menu głównego („Lista zadań”).
   * @returns załadowany dashboard
   */
  async otworzListeZadan(): Promise<DashboardPage> {
    await this.menu.listaZadan.click();
    await this.expectLoaded();
    return this;
  }

  /** Kafelek „Nowe zgłoszenie – jednostka techniczna +”. */
  get przyciskNoweZgloszenieJt(): Locator {
    return this.page.getByRole('main').getByRole('button', { name: /^Nowe zgłoszenie – jednostka techniczna/ });
  }

  /** Przycisk „+ Nowe zgłoszenie” (od 20.11.2026) – formularz z wyborem rodzaju: utworzenie, zmiana, likwidacja (P-70). */
  get przyciskNoweZgloszenie(): Locator {
    return this.page.getByRole('main').getByRole('button', { name: '+ Nowe zgłoszenie', exact: true });
  }

  /**
   * Wiersz sekcji „Moje zgłoszenia” zawierający tekst (np. unikalną nową nazwę ze zgłoszenia).
   * Kolumny: Status, Nazwa pełna, Nazwa krótka, Rodzaj zgł., Typ jedn., Zgłaszający, Czas obsługi, Data zgł., Data obow.
   * @param tekst - tekst identyfikujący zgłoszenie
   * @returns lokator wiersza
   */
  wierszMojegoZgloszenia(tekst: string): Locator {
    return this.sekcja('Moje zgłoszenia')
      .getByRole('row')
      .filter({ has: this.page.getByRole('gridcell') })
      .filter({ hasText: tekst });
  }

  /**
   * Otwiera formularz „Nowe zgłoszenie” (przycisk „+ Nowe zgłoszenie”) i wybiera rodzaj zgłoszenia.
   * @param rodzaj - rodzaj zgłoszenia
   * @returns załadowany formularz z wybranym rodzajem
   */
  async otworzNoweZgloszenie(rodzaj: RodzajZgloszenia): Promise<ZgloszeniePage> {
    // Przycisk jest tylko na dashboardzie – test mógł wcześniej przejść na inny ekran.
    await this.goto();
    await this.przyciskNoweZgloszenie.click();
    const formularz = new ZgloszeniePage(this.page);
    await formularz.expectLoaded();
    await formularz.wybierzRodzaj(rodzaj);
    return formularz;
  }

  /** Wyszukiwarka kolejki „Zgłoszenia do obsługi” (fragment nazwy pełnej lub krótkiej). */
  get wyszukiwarkaZgloszen(): Locator {
    return this.page.getByRole('searchbox', { name: 'Wyszukaj po fragmencie nazwy pełnej lub krótkiej' });
  }

  /** Wiersze kolejki „Zgłoszenia do obsługi” (bez nagłówka). */
  get wierszeKolejki(): Locator {
    return this.page
      .getByRole('main')
      .getByRole('grid')
      .filter({ has: this.page.getByRole('columnheader', { name: 'Zgłaszający' }) })
      .getByRole('row')
      .filter({ has: this.page.getByRole('gridcell') });
  }

  /** Otwiera dashboard z adresu bazowego aplikacji. */
  async goto(): Promise<void> {
    await this.page.goto('./');
    await this.expectLoaded();
  }

  /** Dashboard jest gotowy, gdy widoczne jest menu główne zalogowanego użytkownika. */
  override async expectLoaded(): Promise<void> {
    await expect(this.page).toHaveTitle('Dashboard');
    await this.poPrzejsciuEkranu();
    await expect(this.menu.rejestrJednostek).toBeVisible();
  }

  /**
   * Otwiera formularz nowego zgłoszenia jednostki technicznej (kafelek na dashboardzie).
   * @returns załadowany formularz zgłoszenia
   */
  async otworzNoweZgloszenieJt(): Promise<ZgloszeniePage> {
    // Kafelek jest tylko na dashboardzie – test mógł wcześniej przejść na inny ekran.
    await this.goto();
    await this.przyciskNoweZgloszenieJt.click();
    const formularz = new ZgloszeniePage(this.page);
    await formularz.expectLoaded();
    return formularz;
  }

  /**
   * Wyszukuje w kolejce „Zgłoszenia do obsługi”. Nie czeka na wynik – test sprawdza go asercją na wierszach.
   * @param fraza - fragment nazwy pełnej lub krótkiej
   */
  async wyszukajWKolejce(fraza: string): Promise<void> {
    await this.wyszukiwarkaZgloszen.fill(fraza);
    await this.wyszukiwarkaZgloszen.press('Enter');
  }

  /**
   * Przechodzi do zakładki „Raporty” z menu głównego.
   * @returns załadowany ekran Raporty
   */
  async otworzRaporty(): Promise<RaportyPage> {
    await this.menu.raporty.click();
    const raporty = new RaportyPage(this.page);
    await raporty.expectLoaded();
    return raporty;
  }

  /**
   * Przechodzi do panelu „Zarządzanie” z menu głównego (tylko Administrator).
   * @returns załadowany panel Zarządzanie
   */
  async otworzZarzadzanie(): Promise<ZarzadzaniePage> {
    await this.menu.zarzadzanie.click();
    const zarzadzanie = new ZarzadzaniePage(this.page);
    await zarzadzanie.expectLoaded();
    return zarzadzanie;
  }

  /**
   * Przechodzi do zakładki „Rejestr jednostek” z menu głównego.
   * @returns załadowany ekran Rejestru jednostek
   */
  async otworzRejestrJednostek(): Promise<RejestrJednostekPage> {
    await this.menu.rejestrJednostek.click();
    const rejestr = new RejestrJednostekPage(this.page);
    await rejestr.expectLoaded();
    return rejestr;
  }
}

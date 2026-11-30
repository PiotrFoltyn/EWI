import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './base.page';

/** Rekord parametryzowanej jednostki – sekcja ekranu. */
export enum RekordParametryzacji {
  /** Jednostka główna (JO2 00, Pion – 03). */
  Glowny = 'glowny',
  /** Rekord statystyczny (JO2 97) – pola podczytane z głównej, do wpisania tylko O-ZSI. */
  Statystyczny = 'statystyczny',
}

/** Etykiety pól ekranu parametryzacji (dokładnie jak na ekranie, dev 23.11.2026). */
export enum PoleParametryzacji {
  Jo1 = 'JO1',
  Jo2 = 'JO2',
  Jo3 = 'JO3',
  KodMpk = 'Kod jednostki MPK',
  RodzajMpk = 'Rodzaj MPK',
  Ozsi = 'Identyfikator jednostki O-ZSI',
  NrPs = 'Nr PS',
  NumerRozliczeniowy = 'Nowy numer rozliczeniowy',
  PsJednostkiNadrzednej = 'PS jednostki nadrzędnej',
  KodRegionu = 'KOD regionu',
  RegionOzsi = 'Region O-ZSI',
  NumerRegionu = 'Numer regionu',
  Nip = 'NIP',
  Pid = 'PID',
  WazneOd = 'Ważne od',
  WazneDo = 'Ważne do',
  /** „Wartość” = Nr PS + numer rozliczeniowy (pole SAP WARTOSC). */
  Wartosc = 'Wartość',
  NazwaDluga = 'Nazwa długa',
  /** Adres SAP „ulica_nr” (ulica + nr budynku / nr lokalu). */
  UlicaNumer = 'Ulica / Numer',
  KodPocztowy = 'Kod pocztowy',
  Miasto = 'Miasto',
  OzsiNadrzednej = 'Identyfikator O-ZSI jednostki nadrzędnej (rzeczywistej)',
  OzsiNadrzednejTypologia = 'Jednostka nadrzędna O-ZSI wg nowej typologii',
}

/** Numery nadane w SAP wpisywane na ekranie parametryzacji. */
export interface NumeryParametryzacji {
  /** 3 znaki JO1 po literze podpowiedzianej przez EWI (np. „0A5” → MPK „Y0A50000”). */
  jo1: string;
  /** Identyfikator O-ZSI jednostki głównej (4 znaki). */
  ozsi: string;
  /** Identyfikator O-ZSI rekordu statystycznego (pomijany, gdy rekordu nie ma – Pion). */
  ozsiStatystycznej?: string;
  /** Opcja listy „Rodzaj MPK” jednostki głównej (np. „H - Pomocnicze MPK”). */
  rodzajMpk?: string;
  /** Opcja listy „Nowy numer rozliczeniowy” (np. „10201068”). */
  numerRozliczeniowy?: string;
}

/**
 * Ekran „Parametryzacja – numery z SAP” zaakceptowanego zgłoszenia utworzenia (`/EWI/Parameterization?RequestId=<n>`,
 * tytuł „Parameterization”). Otwiera go przycisk „Parametryzacja” na podglądzie zgłoszenia (tylko obsługujący).
 * Zapis nie wysyła danych do SAP – zgłoszenie zostaje „Zaakceptowane”, kończy je „Zakończ” na podglądzie.
 * Pola nie mają nazw dostępności (etykiety bez powiązania) – lokator przez etykietę i najbliższy kontener z polem.
 * TODO [ZAŁOŻENIE]: `data-testid` / `aria-label` pól parametryzacji w OutSystems.
 */
export class ParametryzacjaPage extends BasePage {
  readonly przyciskZapisz: Locator;
  readonly przyciskAnuluj: Locator;
  /** Informacja „Parametryzacja – numery z SAP” z instrukcją (tryb ręczny SAP, K-12). */
  readonly informacja: Locator;
  /** Komunikaty pól wymaganych (wbudowany komunikat OutSystems). */
  readonly komunikatyWymaganychPol: Locator;
  /** Nagłówek sekcji rekordu statystycznego – brak dla Pionu. */
  readonly naglowekStatystycznej: Locator;

  /**
   * @param page - strona z ekranem parametryzacji
   */
  constructor(page: Page) {
    super(page);
    const main = page.getByRole('main');
    this.przyciskZapisz = main.getByRole('button', { name: /^Zapisz parametryzacj/ });
    this.przyciskAnuluj = main.getByRole('button', { name: 'Anuluj', exact: true });
    this.informacja = main.getByText('Parametryzacja – numery z SAP', { exact: true });
    this.komunikatyWymaganychPol = main.getByText('This field is required.', { exact: true });
    this.naglowekStatystycznej = main.getByText('Jednostka statystyczna', { exact: true });
  }

  /** Ekran gotowy po przejściu i wczytaniu sekcji numerów (przycisk zapisu dostępny). */
  override async expectLoaded(): Promise<void> {
    await expect(this.page).toHaveURL(/Parameterization\?RequestId=[1-9]\d*/);
    await this.poPrzejsciuEkranu();
    await expect(this.informacja).toBeVisible();
    await expect(this.przyciskZapisz).toBeEnabled();
  }

  /**
   * Sekcja rekordu. Rekord statystyczny = najgłębszy kontener z nagłówkiem „Jednostka statystyczna” i polem JO1;
   * rekord główny = najszerszy kontener z polem JO1, który nie obejmuje sekcji statystycznej.
   * @param rekord - rekord z `RekordParametryzacji`
   * @returns lokator kontenera sekcji
   */
  sekcja(rekord: RekordParametryzacji): Locator {
    const main = this.page.getByRole('main');
    const jo1 = this.page.getByText(PoleParametryzacji.Jo1, { exact: true });
    // Lokator w `has`/`hasNot` jest szukany wewnątrz kontenera – bez `main` (wcześniej `naglowekStatystycznej`
    // z `main` nigdy nie pasował: sekcja statystyczna nie była znajdowana, 25.11.2026).
    const naglowek = this.page.getByText('Jednostka statystyczna', { exact: true });
    return rekord === RekordParametryzacji.Statystyczny
      ? main.locator('div').filter({ has: naglowek }).filter({ has: jo1 }).last()
      : main.locator('div').filter({ has: jo1 }).filter({ hasNot: naglowek }).first();
  }

  /**
   * Sekcja jednostki wewnętrznej KOC / SJO na ekranie parametryzacji.
   * TODO [ZAŁOŻENIE]: nagłówek „Jednostka wewnętrzna <n>” jak w formularzu zgłoszenia – niezweryfikowane na dev.
   * @param numer - numer jednostki wewnętrznej (od 1)
   * @returns lokator kontenera sekcji
   */
  sekcjaJednostkiWewnetrznej(numer: number): Locator {
    return this.page
      .getByRole('main')
      .locator('div')
      .filter({ has: this.page.getByText(`Jednostka wewnętrzna ${numer}`, { exact: true }) })
      .filter({ has: this.page.getByText(PoleParametryzacji.Jo1, { exact: true }) })
      .last();
  }

  /**
   * Pole edycji lub lista w podanej sekcji (np. jednostki wewnętrznej).
   * @param sekcja - kontener sekcji
   * @param pole - etykieta z `PoleParametryzacji`
   * @returns lokator `input` / `select`
   */
  poleWSekcji(sekcja: Locator, pole: PoleParametryzacji): Locator {
    return sekcja
      .getByText(pole, { exact: true })
      .first()
      .locator('xpath=ancestor::div[.//input or .//select][1]')
      .locator('input, select')
      .first();
  }

  /**
   * Kontener pola (etykieta + pole) – najbliższy przodek etykiety zawierający pole edycji lub listę.
   * Etykieta bywa w sekcji dwa razy (np. O-ZSI jednostki i jednostki nadrzędnej) – pierwsza to pole rekordu.
   * @param pole - etykieta z `PoleParametryzacji`
   * @param rekord - rekord (domyślnie główny)
   * @returns lokator kontenera
   */
  kontener(pole: PoleParametryzacji, rekord = RekordParametryzacji.Glowny): Locator {
    return this.sekcja(rekord)
      .getByText(pole, { exact: true })
      .first()
      .locator('xpath=ancestor::div[.//input or .//select][1]');
  }

  /**
   * Pole edycji lub lista rekordu.
   * @param pole - etykieta z `PoleParametryzacji`
   * @param rekord - rekord (domyślnie główny)
   * @returns lokator `input` / `select`
   */
  pole(pole: PoleParametryzacji, rekord = RekordParametryzacji.Glowny): Locator {
    // Bez ukrytych pól list wyszukiwanych i pola „wpisz ręcznie” przy numerze rozliczeniowym (dev 25.11.2026).
    return this.kontener(pole, rekord).locator('select, input:not([type=hidden]):not([type=checkbox])').first();
  }

  /**
   * Lista wyszukiwana (DropdownSearch „Select an option”) rekordu – np. „Nr PS” (podpowiedź pierwszego wolnego PS)
   * i „JO2” (np. „00 - Jednostki rzeczywiste”), dev 25.11.2026. Tekst listy = wybrana opcja.
   * @param pole - etykieta z `PoleParametryzacji`
   * @param rekord - rekord (domyślnie główny)
   * @returns lokator listy (rola `combobox`)
   */
  lista(pole: PoleParametryzacji, rekord = RekordParametryzacji.Glowny): Locator {
    return this.kontener(pole, rekord).getByRole('combobox');
  }

  /**
   * Litera JO1 podpowiadana przez EWI przed 3 znakami do wpisania (np. „Y”, „Z”).
   * @param rekord - rekord (domyślnie główny)
   * @returns lokator litery
   */
  literaJo1(rekord = RekordParametryzacji.Glowny): Locator {
    return this.kontener(PoleParametryzacji.Jo1, rekord).getByText(/^[A-Z]$/);
  }

  /**
   * Wpisuje numery nadane w SAP (bez zapisu).
   * @param numery - numery i wybory list
   */
  async wpiszNumery(numery: NumeryParametryzacji): Promise<void> {
    await this.pole(PoleParametryzacji.Jo1).fill(numery.jo1);
    await this.pole(PoleParametryzacji.Ozsi).fill(numery.ozsi);
    if (numery.rodzajMpk) {
      await this.pole(PoleParametryzacji.RodzajMpk).selectOption(numery.rodzajMpk);
    }
    if (numery.numerRozliczeniowy) {
      await this.pole(PoleParametryzacji.NumerRozliczeniowy).selectOption(numery.numerRozliczeniowy);
    }
    if (numery.ozsiStatystycznej) {
      await this.pole(PoleParametryzacji.Ozsi, RekordParametryzacji.Statystyczny).fill(numery.ozsiStatystycznej);
    }
  }

  /**
   * Zapisuje parametryzację i czeka na powrót do podglądu zgłoszenia.
   * TODO [ZAŁOŻENIE]: zachowanie po zapisie niezweryfikowane na dev (23.11.2026 – pola zablokowane, np. „Region O-ZSI”,
   * też są wymagane); przyjęto powrót do podglądu zgłoszenia.
   */
  async zapisz(): Promise<void> {
    await this.przyciskZapisz.click();
    await expect(this.page).toHaveURL(/\/Request\?RequestId=[1-9]\d*/);
  }

  /**
   * Komunikat walidacji o treści pasującej do wzorca (bez rozróżniania wielkości liter) – treści walidacji
   * unikalności i formatów nieustalone (P-04), dlatego fragment.
   * @param wzorzec - wzorzec treści komunikatu
   * @returns lokator pierwszego widocznego komunikatu
   */
  komunikatZWzorcem(wzorzec: string): Locator {
    return this.page.getByText(new RegExp(wzorzec, 'i')).filter({ visible: true }).first();
  }

  /** Próbuje zapisać parametryzację (bez czekania na wynik) – do testów walidacji. */
  async sprobujZapisac(): Promise<void> {
    await this.przyciskZapisz.click();
  }

  /**
   * PS podpowiadany przez EWI w liście „Nr PS” (pierwszy wolny, dev 25.11.2026) – wartość zależy od stanu dev.
   * @returns 4-cyfrowy numer PS
   */
  async podpowiedzianyPs(): Promise<string> {
    const lista = this.lista(PoleParametryzacji.NrPs);
    await expect(lista).toHaveText(/\d{4}/);
    return /\d{4}/.exec(await lista.innerText())?.[0] ?? '';
  }
}

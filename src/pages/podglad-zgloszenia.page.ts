import { type Download, expect, type Locator, type Page } from '@playwright/test';
import { escapujRegex } from '../utils/wzorce';
import { BasePage } from './base.page';
import { ParametryzacjaPage } from './parametryzacja.page';
import { ZgloszeniePage } from './zgloszenie.page';
import { ZmianaDanychZgloszeniaPage } from './zmiana-danych-zgloszenia.page';

/** Status zgłoszenia (tekst jak w aplikacji). */
export enum StatusZgloszenia {
  Zarejestrowane = 'Zarejestrowane',
  AkceptacjaKosztow = 'Akceptacja kosztów',
  WRealizacji = 'W realizacji',
  Zaakceptowane = 'Zaakceptowane',
  Zakonczone = 'Zakończone',
  Wycofane = 'Wycofane',
  Odrzucone = 'Odrzucone',
  ZwroconeDoPoprawy = 'Zwrócone do poprawy',
}

/** Etap obsługi w komunikacie (alert `status`) nad „Danymi zgłoszenia” – zależy od rodzaju zgłoszenia. */
export enum EtapWeryfikacji {
  Zmiany = 'Weryfikacja zmiany',
  Likwidacji = 'Weryfikacja likwidacji',
}

/** Kolumny wiersza sekcji „Zmiany do wprowadzenia” (kolejność jak na ekranie). */
export enum KolumnaZmiany {
  Pole = 0,
  Bylo = 1,
  Bedzie = 2,
  PoleWSap = 3,
  OdKiedy = 4,
}

/** Kolumny „Historii zgłoszenia” (kolejność jak na ekranie). */
export enum KolumnaHistoriiZgloszenia {
  Data = 0,
  Status = 1,
  Zdarzenie = 2,
  Komentarz = 3,
  Osoba = 4,
}

/**
 * Podgląd zgłoszenia (`/EWI/Request?RequestId=<n>`): dane zgłoszenia ze statusem, „Zmiany do wprowadzenia”
 * (Pole / Było / Będzie), historia zgłoszenia i akcje (np. „Wycofaj zgłoszenie”).
 * Obsługa przez administratora: „Przejmij” (Zarejestrowane → W realizacji), „Zaakceptuj” (→ Zaakceptowane),
 * „Przejdź do zmiany danych” (ekran realizacji zmiany).
 */
export class PodgladZgloszeniaPage extends BasePage {
  /** Treść podglądu (dane zgłoszenia, jednostki, zmiany) – sekcje nie mają ról ani osobnych kart. */
  readonly daneZgloszenia: Locator;
  /** Nagłówek sekcji „Dane zgłoszenia” – pojawia się po wczytaniu zgłoszenia. */
  readonly naglowekDanych: Locator;
  readonly przyciskWycofaj: Locator;
  readonly przyciskPrzejmij: Locator;
  readonly przyciskZaakceptuj: Locator;
  readonly przyciskPrzejdzDoZmianyDanych: Locator;
  readonly przyciskZwrocDoPoprawy: Locator;
  readonly przyciskOdrzuc: Locator;
  /** Akcja zgłaszającego przy zgłoszeniu zwróconym do poprawy. */
  readonly przyciskPopraw: Locator;
  /** Komunikat po akcji, np. „Zgłoszenie zostało wysłane.”, „Zgłoszenie wycofane.”. */
  readonly komunikat: Locator;
  /** Tabela „Historia zgłoszenia” (Data, Status, Zdarzenie, Komentarz, Osoba). */
  readonly historia: Locator;
  /** Link „Pobierz” załącznika zgłoszenia (przy nazwie pliku w „Cel / podstawa”). */
  readonly linkPobierzZalacznik: Locator;
  /**
   * Sekcja „Rekordy do zamknięcia” zgłoszenia likwidacji (MPK, JO2, Nazwa, Rodzaj MPK, O-ZSI, Ważne do).
   * Sekcje to kontenery bez ról – najszerszy kontener z tytułem sekcji, który nie obejmuje już sekcji
   * „Umiejscowienie i struktura jednostki” (ta ma tabelę o podobnych kolumnach).
   */
  readonly sekcjaRekordowDoZamkniecia: Locator;
  /** Wartości kolumny JO2 rekordów do zamknięcia (np. „00” – MPK główny, „97” – statystyczny, „03” – Pion). */
  readonly jo2RekordowDoZamkniecia: Locator;
  /** Widoczne przyciski akcji podglądu – do sprawdzenia, że dostępne są wyłącznie oczekiwane akcje. */
  readonly przyciskiAkcji: Locator;
  /** Decyzje administratora po przejęciu: „Zwróć do poprawy”, „Odrzuć”, „Zaakceptuj”. */
  readonly akcjeDecyzji: Locator;
  /** Kontrolki edycji w treści podglądu (pola tekstowe, listy, pola wyboru) – podgląd jest tylko do odczytu. */
  readonly kontrolkiEdycji: Locator;
  /**
   * Okno „Zwrot do poprawy” (komentarz dla zgłaszającego, „Anuluj” / „Zwróć”). Dev 23.11.2026: tytuł „Zwrot do
   * poprawy”, etykieta „Komentarz” bez powiązania z polem (dlatego pole po roli w oknie).
   */
  readonly oknoZwrotu: Locator;
  /** Pole komentarza w oknie zwrotu (jedyne pole tekstowe okna). */
  readonly komentarzZwrotu: Locator;
  /** Nagłówek „Komentarz administratora (<login>, <data>)” nad danymi zgłoszenia zwróconego do poprawy. */
  readonly naglowekKomentarzaAdministratora: Locator;
  /** Okno „Odrzucenie zgłoszenia” (pole „Komentarz”, „Anuluj” / „Odrzuć”) – ten sam układ co okno zwrotu. */
  readonly oknoOdrzucenia: Locator;
  /** Okno „Wycofanie zgłoszenia” (komentarz opcjonalny, „Anuluj” / „Wycofaj”; dev 23.11.2026 – bez „X”). */
  readonly oknoWycofania: Locator;
  /** Kontrolki, które pozwalałyby zmienić lub usunąć wpis „Historii zgłoszenia”. */
  readonly kontrolkiEdycjiHistorii: Locator;
  /** Zaakceptowane zgłoszenie utworzenia (obsługujący): „Parametryzacja” – ekran numerów z SAP. */
  readonly przyciskParametryzacja: Locator;
  /** Zaakceptowane zgłoszenie utworzenia (obsługujący): „Zakończ” – po wprowadzeniu danych w SAP. */
  readonly przyciskZakoncz: Locator;
  /** Akcje akceptującego koszty ([FIG] – niezweryfikowane na dev, brak konta roli). */
  readonly przyciskPobierzDoObslugi: Locator;
  readonly przyciskAkceptujKoszty: Locator;
  /**
   * Okno „Odrzucić koszty?” akceptującego (pole „Komentarz dla zgłaszającego”, przycisk „Odrzuć zgłoszenie”) –
   * wg [FIG], niezweryfikowane na dev (brak konta roli).
   */
  readonly oknoOdrzuceniaKosztow: Locator;
  /** Pole „Komentarz dla zgłaszającego” w oknie odrzucenia kosztów (jedyne pole tekstowe okna). */
  readonly komentarzOdrzuceniaKosztow: Locator;
  /** Numer zgłoszenia (RequestId), gdy nie ma go w adresie strony – podstawa `adres()` i `numer()`. */
  private readonly numerZgloszenia?: string;

  /**
   * @param page - strona z podglądem zgłoszenia
   * @param numerZgloszenia - numer zgłoszenia (RequestId) z odpowiedzi serwera po wysłaniu; potrzebny, gdy podgląd
   *   wyświetla się pod adresem formularza (`Request?RequestId=0&…`)
   */
  constructor(page: Page, numerZgloszenia?: string) {
    super(page);
    this.numerZgloszenia = numerZgloszenia;
    const main = page.getByRole('main');
    this.daneZgloszenia = main;
    this.naglowekDanych = main.getByText('Dane zgłoszenia', { exact: true });
    this.przyciskWycofaj = main.getByRole('button', { name: 'Wycofaj zgłoszenie' });
    this.przyciskPrzejmij = main.getByRole('button', { name: 'Przejmij', exact: true });
    this.przyciskZaakceptuj = main.getByRole('button', { name: 'Zaakceptuj', exact: true });
    this.przyciskPrzejdzDoZmianyDanych = main.getByRole('button', { name: 'Przejdź do zmiany danych' });
    this.przyciskZwrocDoPoprawy = main.getByRole('button', { name: 'Zwróć do poprawy' });
    this.przyciskOdrzuc = main.getByRole('button', { name: 'Odrzuć', exact: true });
    this.przyciskPopraw = main.getByRole('button', { name: /^Popraw/ });
    this.komunikat = page.locator('.feedback-message');
    this.historia = main.getByRole('grid').filter({ has: page.getByRole('columnheader', { name: 'Zdarzenie' }) });
    this.linkPobierzZalacznik = main.getByRole('link', { name: /Pobierz$/ });
    this.sekcjaRekordowDoZamkniecia = main
      .locator('div')
      .filter({ has: page.getByText('Rekordy do zamknięcia', { exact: true }) })
      .filter({ hasNot: page.getByText('Umiejscowienie i struktura jednostki', { exact: true }) })
      .first();
    this.jo2RekordowDoZamkniecia = this.sekcjaRekordowDoZamkniecia.getByText(/^\d{2}$/);
    this.przyciskiAkcji = main.getByRole('button').filter({ visible: true });
    this.akcjeDecyzji = this.przyciskZwrocDoPoprawy.or(this.przyciskOdrzuc).or(this.przyciskZaakceptuj);
    this.kontrolkiEdycji = main
      .getByRole('textbox')
      .or(main.getByRole('combobox'))
      .or(main.getByRole('checkbox'))
      .or(main.getByRole('radio'))
      .or(main.getByRole('spinbutton'));
    this.oknoZwrotu = page.getByRole('dialog').filter({ hasText: 'Zwrot do poprawy' });
    this.komentarzZwrotu = this.oknoZwrotu.getByRole('textbox');
    this.naglowekKomentarzaAdministratora = main.getByText(/^Komentarz administratora \(/);
    this.oknoOdrzucenia = page.getByRole('dialog').filter({ hasText: 'Odrzucenie zgłoszenia' });
    this.oknoWycofania = page.getByRole('dialog').filter({ hasText: 'Wycofanie zgłoszenia' });
    this.kontrolkiEdycjiHistorii = this.historia
      .getByRole('button')
      .or(this.historia.getByRole('link'))
      .or(this.historia.getByRole('textbox'))
      .or(this.historia.getByRole('checkbox'))
      .or(this.historia.getByRole('combobox'))
      .or(this.historia.locator('[contenteditable="true"]'));
    this.przyciskParametryzacja = main.getByRole('button', { name: 'Parametryzacja', exact: true });
    this.przyciskZakoncz = main.getByRole('button', { name: 'Zakończ', exact: true });
    this.przyciskPobierzDoObslugi = main.getByRole('button', { name: 'Pobierz do obsługi' });
    this.przyciskAkceptujKoszty = main.getByRole('button', { name: 'Akceptuj koszty' });
    this.oknoOdrzuceniaKosztow = page.getByRole('dialog').filter({ hasText: 'Odrzucić koszty?' });
    this.komentarzOdrzuceniaKosztow = this.oknoOdrzuceniaKosztow.getByRole('textbox');
  }

  /**
   * Akceptuje przejęte zgłoszenie utworzenia. Dev 23.11.2026: bez okna potwierdzenia – od razu „Zaakceptowane”,
   * a podgląd pokazuje „Parametryzacja” i „Zakończ” (inaczej niż zgłoszenie zmiany – `zaakceptuj`).
   */
  async zaakceptujUtworzenie(): Promise<void> {
    await this.przyciskZaakceptuj.click();
    await expect(this.przyciskParametryzacja).toBeVisible();
    await expect(this.status(StatusZgloszenia.Zaakceptowane)).toBeVisible();
  }

  /**
   * Otwiera ekran parametryzacji zaakceptowanego zgłoszenia utworzenia.
   * @returns załadowany ekran parametryzacji
   */
  async otworzParametryzacje(): Promise<ParametryzacjaPage> {
    await this.przyciskParametryzacja.click();
    const parametryzacja = new ParametryzacjaPage(this.page);
    await parametryzacja.expectLoaded();
    return parametryzacja;
  }

  /**
   * Klika „Zakończ” i potwierdza w oknie wprowadzenie danych w SAP (bez czekania na wynik) – do testów walidacji.
   * TODO [ZAŁOŻENIE]: okno potwierdzenia z przypadków TS_33 / TS_34 – nazwy przycisku niezweryfikowane na dev.
   */
  async sprobujZakonczyc(): Promise<void> {
    await this.przyciskZakoncz.click();
    const okno = this.page.getByRole('dialog').filter({ visible: true });
    await okno.getByRole('button', { name: /^(Zakończ|Potwierdź|Tak)/ }).click();
  }

  /** Kończy zgłoszenie utworzenia („Zakończ” + potwierdzenie) i czeka na status „Zakończone”. */
  async zakonczUtworzenie(): Promise<void> {
    await this.sprobujZakonczyc();
    await expect(this.status(StatusZgloszenia.Zakonczone)).toBeVisible({ timeout: 30_000 });
  }

  /** Akceptujący koszty pobiera zgłoszenie do obsługi i czeka, aż akcja zniknie (zgłoszenie przypisane). */
  async pobierzDoObslugi(): Promise<void> {
    await this.przyciskPobierzDoObslugi.click();
    await expect(this.przyciskPobierzDoObslugi).toHaveCount(0);
  }

  /** Akceptuje koszty (okno „Zaakceptować koszty?”) i czeka na status „Zarejestrowane”. */
  async akceptujKoszty(): Promise<void> {
    await this.przyciskAkceptujKoszty.click();
    const okno = this.page.getByRole('dialog').filter({ hasText: 'Zaakceptować koszty?' });
    await okno.getByRole('button', { name: /^(Akceptuj|Zaakceptuj)/ }).click();
    await expect(this.status(StatusZgloszenia.Zarejestrowane)).toBeVisible();
  }

  /**
   * Odrzuca koszty z komentarzem dla zgłaszającego (okno „Odrzucić koszty?”) i czeka na status „Odrzucone”.
   * @param komentarz - komentarz akceptującego
   */
  async odrzucKoszty(komentarz: string): Promise<void> {
    await this.otworzOdrzucenieKosztow();
    await this.sprobujOdrzucicKoszty(komentarz);
    await expect(this.oknoOdrzuceniaKosztow).toBeHidden();
    await expect(this.status(StatusZgloszenia.Odrzucone)).toBeVisible();
  }

  /** Akceptujący koszty klika „Odrzuć” i czeka na okno „Odrzucić koszty?”. */
  async otworzOdrzucenieKosztow(): Promise<void> {
    await this.przyciskOdrzuc.click();
    await expect(this.oknoOdrzuceniaKosztow).toBeVisible();
  }

  /**
   * W otwartym oknie „Odrzucić koszty?” wpisuje komentarz (pusty = pole puste) i klika „Odrzuć zgłoszenie”.
   * Nie czeka na wynik – do testów walidacji; odrzucenie z oczekiwaniem na status: `odrzucKoszty`.
   * @param komentarz - komentarz dla zgłaszającego
   */
  async sprobujOdrzucicKoszty(komentarz: string): Promise<void> {
    await this.komentarzOdrzuceniaKosztow.fill(komentarz);
    await this.oknoOdrzuceniaKosztow.getByRole('button', { name: 'Odrzuć zgłoszenie', exact: true }).click();
  }

  /**
   * Numer zgłoszenia w formacie z karty jednostki i historii zmian („ZG/<rok>/<RequestId 4 cyfry>”, dev 23.11.2026).
   * Podgląd nie pokazuje numeru – jest wyliczany z adresu.
   * @param rok - rok złożenia zgłoszenia
   * @returns numer zgłoszenia, np. „ZG/2026/0115”
   */
  numer(rok: number): string {
    const id = new URL(this.adres()).searchParams.get('RequestId') ?? '';
    return `ZG/${rok}/${id.padStart(4, '0')}`;
  }

  /**
   * Komórki wskazanej kolumny we wszystkich wpisach „Historii zgłoszenia”.
   * @param kolumna - kolumna z `KolumnaHistoriiZgloszenia`
   * @returns lokator komórek (po jednej na wpis)
   */
  komorkiHistorii(kolumna: KolumnaHistoriiZgloszenia): Locator {
    return this.wpisyHistorii.locator(`td:nth-child(${kolumna + 1})`);
  }

  /** Klika „Odrzuć” i czeka na okno „Odrzucenie zgłoszenia”. */
  async otworzOdrzucenie(): Promise<void> {
    await this.przyciskOdrzuc.click();
    await expect(this.oknoOdrzucenia).toBeVisible();
  }

  /**
   * W otwartym oknie odrzucenia wpisuje komentarz (pusty = pole puste) i klika „Odrzuć”. Nie czeka na wynik.
   * @param komentarz - uzasadnienie odrzucenia
   */
  async sprobujOdrzucic(komentarz: string): Promise<void> {
    await this.oknoOdrzucenia.getByRole('textbox').fill(komentarz);
    await this.oknoOdrzucenia.getByRole('button', { name: 'Odrzuć', exact: true }).click();
  }

  /**
   * Odrzuca przejęte zgłoszenie z uzasadnieniem i czeka na status „Odrzucone”.
   * @param komentarz - uzasadnienie odrzucenia
   */
  async odrzuc(komentarz: string): Promise<void> {
    await this.otworzOdrzucenie();
    await this.sprobujOdrzucic(komentarz);
    await expect(this.oknoOdrzucenia).toBeHidden();
    await expect(this.status(StatusZgloszenia.Odrzucone)).toBeVisible();
  }

  /** Klika „Wycofaj zgłoszenie” i czeka na okno „Wycofanie zgłoszenia”. */
  async otworzWycofanie(): Promise<void> {
    await this.przyciskWycofaj.click();
    await expect(this.oknoWycofania).toBeVisible();
  }

  /**
   * W otwartym oknie wycofania wpisuje komentarz, klika „Wycofaj” i czeka na status „Wycofane”.
   * @param komentarz - komentarz do wycofania (opcjonalny w aplikacji)
   */
  async potwierdzWycofanie(komentarz: string): Promise<void> {
    await this.oknoWycofania.getByRole('textbox').fill(komentarz);
    await this.oknoWycofania.getByRole('button', { name: 'Wycofaj', exact: true }).click();
    await expect(this.status(StatusZgloszenia.Wycofane)).toBeVisible();
  }

  /** W otwartym oknie wycofania klika „Anuluj” i czeka na zamknięcie okna. */
  async anulujWycofanie(): Promise<void> {
    await this.oknoWycofania.getByRole('button', { name: 'Anuluj', exact: true }).click();
    await expect(this.oknoWycofania).toBeHidden();
  }

  /**
   * Wzorzec komentarza administratora prezentowanego zgłaszającemu: nagłówek z loginem i datą, treść komentarza,
   * a dopiero po nich sekcja „Dane zgłoszenia” (komentarz jest na górze szczegółów).
   * @param login - login administratora, który zwrócił zgłoszenie
   * @param data - data zwrotu (RRRR-MM-DD)
   * @param komentarz - treść komentarza
   * @returns wzorzec do `toContainText` na `daneZgloszenia`
   */
  wzorzecKomentarzaAdministratora(login: string, data: string, komentarz: string): RegExp {
    return new RegExp(
      `Komentarz administratora \\(${escapujRegex(login)}, ${escapujRegex(data)}\\)\\s*${escapujRegex(komentarz)}[\\s\\S]*Dane zgłoszenia`,
    );
  }

  /** Klika „Zwróć do poprawy” i czeka na okno „Zwrot do poprawy”. */
  async otworzZwrotDoPoprawy(): Promise<void> {
    await this.przyciskZwrocDoPoprawy.click();
    await expect(this.oknoZwrotu).toBeVisible();
  }

  /**
   * W otwartym oknie zwrotu wpisuje komentarz (pusty = pole zostaje puste) i klika „Zwróć”. Nie czeka na wynik –
   * do testów walidacji; zwrot z oczekiwaniem na status: `zwrocDoPoprawy`.
   * @param komentarz - komentarz dla zgłaszającego
   */
  async sprobujZwrocic(komentarz: string): Promise<void> {
    await this.komentarzZwrotu.fill(komentarz);
    await this.oknoZwrotu.getByRole('button', { name: 'Zwróć', exact: true }).click();
  }

  /** W otwartym oknie zwrotu klika „Anuluj” i czeka na zamknięcie okna. */
  async anulujZwrot(): Promise<void> {
    await this.oknoZwrotu.getByRole('button', { name: 'Anuluj', exact: true }).click();
    await expect(this.oknoZwrotu).toBeHidden();
  }

  /**
   * Akcja zgłaszającego „Popraw i wyślij ponownie” – formularz poprawy otwiera się w miejscu podglądu (ten sam adres).
   * Dev 23.11.2026: formularz nie zaznacza wcześniej zgłoszonych zmian – trzeba je wskazać ponownie.
   * @returns załadowany formularz poprawy (przycisk „Wyślij ponownie”)
   */
  async popraw(): Promise<ZgloszeniePage> {
    await this.przyciskPopraw.click();
    const formularz = new ZgloszeniePage(this.page);
    await formularz.expectLoaded();
    return formularz;
  }

  /**
   * Komunikat etapu obsługi nad „Danymi zgłoszenia” (np. „Weryfikacja likwidacji”).
   * @param etap - etap z `EtapWeryfikacji`
   * @returns lokator komunikatu (rola `status`)
   */
  etap(etap: EtapWeryfikacji): Locator {
    return this.page.getByRole('main').getByRole('status').filter({ hasText: etap });
  }

  /**
   * Wiersz sekcji „Zmiany do wprowadzenia” po nazwie pola (bez znajomości wartości – „Było” zależy od jednostki).
   * Lista OutSystems bez ról tabeli: wiersz to bezpośredni potomek kontenera `.list` (klasa OutSystems UI,
   * nie generowane ID). TODO [ZAŁOŻENIE]: `data-testid` wierszy zmian.
   * @param pole - nazwa pola w kolumnie „Pole” (np. „Nazwa”)
   * @returns lokator wiersza zmiany
   */
  wierszZmianyPola(pole: string): Locator {
    return this.page
      .getByRole('main')
      .locator('.list > div')
      .filter({ has: this.page.getByText(pole, { exact: true }) });
  }

  /**
   * Komórka wiersza „Zmiany do wprowadzenia”.
   * @param wiersz - wiersz z `wierszZmianyPola`
   * @param kolumna - kolumna z `KolumnaZmiany`
   * @returns lokator komórki
   */
  komorkaZmiany(wiersz: Locator, kolumna: KolumnaZmiany): Locator {
    return wiersz.locator(':scope > div').nth(kolumna);
  }

  /**
   * Wzorzec pary etykieta–wartość w treści podglądu (etykieta i wartość to osobne elementy bez powiązania).
   * @param etykieta - etykieta pola, np. „Zmiana obowiązuje od”
   * @param wartosc - oczekiwana wartość
   * @returns wzorzec do `toContainText` na `daneZgloszenia`
   */
  wzorzecPola(etykieta: string, wartosc: string): RegExp {
    return new RegExp(`${escapujRegex(etykieta)}\\s*${escapujRegex(wartosc)}`);
  }

  /**
   * Próbuje zmienić wartość prezentowaną na podglądzie gestami użytkownika (dwuklik, wpisanie tekstu, Delete).
   * Nie sprawdza wyniku – test potwierdza, że wartość pozostała bez zmian.
   * @param wartosc - prezentowana wartość (dokładny tekst)
   * @param tekst - wpisywany tekst
   */
  async sprobujEdytowac(wartosc: string, tekst: string): Promise<void> {
    await this.daneZgloszenia.getByText(wartosc, { exact: true }).first().dblclick();
    await this.page.keyboard.type(tekst);
    await this.page.keyboard.press('Delete');
  }

  /**
   * Pobiera załącznik zgłoszenia linkiem „Pobierz”.
   * @returns pobrany plik (Playwright `Download`)
   */
  async pobierzZalacznik(): Promise<Download> {
    const pobieranie = this.page.waitForEvent('download');
    await this.linkPobierzZalacznik.click();
    return pobieranie;
  }

  /** Podgląd jest gotowy, gdy adres zawiera numer zapisanego zgłoszenia i wczytały się dane zgłoszenia. */
  override async expectLoaded(): Promise<void> {
    await expect(this.page).toHaveURL(/RequestId=[1-9]\d*/);
    await this.poPrzejsciuEkranu();
    await expect(this.naglowekDanych).toBeVisible();
  }

  /**
   * Status zgłoszenia w sekcji „Dane zgłoszenia” (dokładny tekst). Ten sam tekst bywa w „Historii zgłoszenia”, ale
   * sekcja danych jest w dokumencie wcześniej – dlatego pierwszy element.
   * @param status - oczekiwany status
   * @returns lokator tekstu statusu
   */
  status(status: StatusZgloszenia): Locator {
    return this.daneZgloszenia.getByText(status, { exact: true }).first();
  }

  /**
   * Wiersz sekcji „Zmiany do wprowadzenia” (Pole / Było / Będzie / Pole w SAP / Od kiedy) z podanym polem i nową
   * wartością. Sekcja to zwykłe kontenery bez ról tabeli – wiersz = najgłębszy div zawierający obie wartości.
   * @param pole - nazwa pola w kolumnie „Pole” (np. „Nazwa skrócona”)
   * @param nowaWartosc - wartość w kolumnie „Będzie”
   * @returns lokator wiersza (pusty, gdy takiej zmiany nie ma)
   */
  wierszZmiany(pole: string, nowaWartosc: string): Locator {
    return this.page
      .getByRole('main')
      .locator('div')
      .filter({ has: this.page.getByText(pole, { exact: true }) })
      .filter({ has: this.page.getByText(nowaWartosc, { exact: true }) })
      .last();
  }

  /**
   * Pole „Obsługuje” sekcji „Dane zgłoszenia” z podanym loginem (np. „Obsługuje EWI_Admin (Ty) – od 2026-11-20”).
   * Etykieta i wartość to osobne elementy, więc sprawdza się je wzorcem na treści podglądu (`daneZgloszenia`).
   * @param login - login obsługującego administratora
   * @returns wzorzec do `toContainText` na `daneZgloszenia`
   */
  wzorzecObslugujacego(login: string): RegExp {
    return new RegExp(`Obsługuje\\s*${escapujRegex(login)}`);
  }

  /**
   * Wiersze „Historii zgłoszenia” zawierające tekst (np. status, zdarzenie lub osobę).
   * @param tekst - szukany tekst
   * @returns lokator wierszy historii
   */
  wierszeHistorii(tekst: string): Locator {
    return this.wpisyHistorii.filter({ hasText: tekst });
  }

  /** Wszystkie wpisy „Historii zgłoszenia” (bez nagłówka) – w kolejności chronologicznej. */
  get wpisyHistorii(): Locator {
    return this.historia.getByRole('row').filter({ has: this.page.getByRole('gridcell') });
  }

  /**
   * Zwraca przejęte zgłoszenie do poprawy (okno z komentarzem → „Zwróć”) i czeka na status „Zwrócone do poprawy”.
   * @param komentarz - komentarz dla zgłaszającego
   */
  async zwrocDoPoprawy(komentarz: string): Promise<void> {
    await this.otworzZwrotDoPoprawy();
    await this.sprobujZwrocic(komentarz);
    await expect(this.oknoZwrotu).toBeHidden();
    await expect(this.status(StatusZgloszenia.ZwroconeDoPoprawy)).toBeVisible();
  }

  /**
   * Otwiera to zgłoszenie ponownie (jak zgłaszający wracający do swojego zgłoszenia) – odświeża dane i akcje.
   * @returns załadowany podgląd zgłoszenia
   */
  async otworzPonownie(): Promise<PodgladZgloszeniaPage> {
    await this.page.goto(this.adres());
    const podglad = new PodgladZgloszeniaPage(this.page);
    await podglad.expectLoaded();
    return podglad;
  }

  /**
   * Adres podglądu (`Request?RequestId=<n>`) – do późniejszego otwarcia zgłoszenia (np. wycofania po teście).
   * Z numerem z odpowiedzi serwera budowany z niego, bo podgląd po wysłaniu formularza otwartego z karty jednostki
   * zostaje pod adresem `Request?RequestId=0&…&PresetOperationCode=Change` (osdev 26.11.2026).
   */
  adres(): string {
    if (this.numerZgloszenia === undefined) {
      return this.page.url();
    }
    return new URL(`Request?RequestId=${this.numerZgloszenia}`, this.page.url()).toString();
  }

  /**
   * Wycofuje zgłoszenie (okno „Wycofanie zgłoszenia”, komentarz opcjonalny) i czeka na status „Wycofane”.
   * @param komentarz - komentarz do wycofania
   */
  async wycofaj(komentarz: string): Promise<void> {
    await this.otworzWycofanie();
    await this.potwierdzWycofanie(komentarz);
  }

  /** Przejmuje zgłoszenie do obsługi (akcja administratora) i czeka na status „W realizacji”. */
  async przejmij(): Promise<void> {
    await this.przyciskPrzejmij.click();
    await expect(this.status(StatusZgloszenia.WRealizacji)).toBeVisible();
  }

  /**
   * Akceptuje przejęte zgłoszenie (okno „Zaakceptować zgłoszenie?” → „Zaakceptuj i przejdź do zmiany danych”).
   * Aplikacja od razu otwiera ekran realizacji. Po akceptacji nie można już zwrócić ani odrzucić zgłoszenia,
   * a zgłaszający dostaje mail z informacją.
   * @returns załadowany ekran zmiany danych zaakceptowanego zgłoszenia
   */
  async zaakceptuj(): Promise<ZmianaDanychZgloszeniaPage> {
    await this.przyciskZaakceptuj.click();
    const okno = this.page.getByRole('dialog').filter({ hasText: 'Zaakceptować zgłoszenie?' });
    await expect(okno).toBeVisible();
    await okno.getByRole('button', { name: 'Zaakceptuj i przejdź do zmiany danych' }).click();
    const zmianaDanych = new ZmianaDanychZgloszeniaPage(this.page);
    await zmianaDanych.expectLoaded();
    return zmianaDanych;
  }

  /**
   * Otwiera ekran realizacji zgłoszenia już zaakceptowanego (powrót do zgłoszenia, np. z kolejki „Czeka na SAP”).
   * @returns załadowany ekran zmiany danych
   */
  async przejdzDoZmianyDanych(): Promise<ZmianaDanychZgloszeniaPage> {
    await this.przyciskPrzejdzDoZmianyDanych.click();
    const zmianaDanych = new ZmianaDanychZgloszeniaPage(this.page);
    await zmianaDanych.expectLoaded();
    return zmianaDanych;
  }
}

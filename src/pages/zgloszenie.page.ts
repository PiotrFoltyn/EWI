import { expect, type Locator, type Page } from '@playwright/test';
import { KalendarzComponent } from '../components/kalendarz.component';
import { escapujRegex } from '../utils/wzorce';
import { BasePage } from './base.page';
import { PodgladZgloszeniaPage } from './podglad-zgloszenia.page';

/** Rodzaj zgłoszenia – opcja listy „Rodzaj zgłoszenia*”. */
export enum RodzajZgloszenia {
  Utworzenie = 'Utworzenie',
  Zmiana = 'Zmiana',
  Likwidacja = 'Likwidacja',
}

/** Pole zgłoszenia zmiany zaznaczane w sekcji „Wybierz co zmieniasz” (etykieta dokładnie jak w formularzu). */
export enum PoleZmiany {
  NazwaPelna = 'Nazwa pełna',
  NazwaDluga = 'Nazwa długa (do 40 znaków)',
  NazwaKrotka = 'Nazwa krótka (skrót, do 20 znaków)',
  Ulica = 'Ulica',
  NrBudynku = 'Nr budynku',
  NrLokalu = 'Nr lokalu',
  KodPocztowy = 'Kod pocztowy',
  Miasto = 'Miasto',
}

/**
 * Formularz zgłoszenia jednostki (`/EWI/Request?RequestId=0…`) – utworzenie, zmiana lub likwidacja.
 * Otwierany z dashboardu („Nowe zgłoszenie – …”) albo z karty jednostki („Zgłoś zmianę” / „Zgłoś likwidację”) –
 * wtedy jednostka i rodzaj są ustawione. Po wysłaniu aplikacja przechodzi do podglądu zgłoszenia.
 */
export class ZgloszeniePage extends BasePage {
  readonly rodzajZgloszenia: Locator;
  /** Informacja „Wybrana jednostka: <nazwa> · MPK <mpk>”. */
  readonly wybranaJednostka: Locator;
  /** Lista wyboru jednostki („Jednostka (nazwa, MPK lub O-ZSI)”). */
  readonly poleJednostki: Locator;
  /** Data zmiany („Zmiana obowiązuje od*”) albo likwidacji („Data likwidacji*”) – zależnie od rodzaju. */
  readonly kalendarz: KalendarzComponent;
  readonly uzasadnienie: Locator;
  readonly ewidencjaKosztowTak: Locator;
  readonly ewidencjaKosztowNie: Locator;
  readonly przyciskWyslij: Locator;
  readonly przyciskAnuluj: Locator;
  /** Okno „Anulować zgłoszenie?” z przyciskami „Wróć do formularza” i „Anuluj zgłoszenie”. */
  readonly oknoAnulowania: Locator;
  /**
   * Pole wyboru plików załącznika. Ukryte `input[type=file]` bez etykiety w dostępności (przycisk dodawania to
   * stylizowany kontener) – CSS jest jedynym stabilnym lokatorem. TODO: `data-testid` w OutSystems.
   */
  readonly poleZalacznika: Locator;
  /** Komunikat listy wyboru jednostki, gdy wyszukiwanie nic nie zwróciło. */
  readonly brakWynikowWyszukiwania: Locator;
  /** Komunikat aplikacji u góry ekranu (np. „Dla tej jednostki istnieje już otwarte zgłoszenie nr …”) – klasa OutSystems. */
  readonly komunikat: Locator;
  /** Link nawigacji formularza do sekcji wyboru pól – pojawia się dopiero po wybraniu jednostki do zmiany. */
  readonly linkWyboruPol: Locator;

  /**
   * @param page - strona z otwartym formularzem zgłoszenia
   */
  constructor(page: Page) {
    super(page);
    const main = page.getByRole('main');
    this.rodzajZgloszenia = main.getByRole('combobox', { name: 'Rodzaj zgłoszenia*' });
    this.wybranaJednostka = main.getByText(/^Wybrana jednostka:/);
    this.poleJednostki = main.getByRole('button', { name: 'Select an option' }).first();
    this.kalendarz = new KalendarzComponent(
      page,
      main.getByRole('combobox', { name: /^(Zmiana obowiązuje od|Data likwidacji)\*$/ }),
    );
    this.uzasadnienie = main.getByRole('textbox', { name: 'Uzasadnienie zgłoszenia*' });
    this.ewidencjaKosztowTak = main.getByRole('radio', { name: 'Tak' });
    this.ewidencjaKosztowNie = main.getByRole('radio', { name: 'Nie' });
    this.przyciskWyslij = main.getByRole('button', { name: 'Wyślij zgłoszenie' });
    this.przyciskAnuluj = main.getByRole('button', { name: 'Anuluj', exact: true });
    this.oknoAnulowania = page.getByRole('dialog').filter({ hasText: 'Anulować zgłoszenie?' });
    this.poleZalacznika = main.locator('input[type=file]');
    this.brakWynikowWyszukiwania = page
      .getByRole('listbox')
      .filter({ visible: true })
      .getByText('Brak wyników.', { exact: true });
    this.linkWyboruPol = main.getByRole('link', { name: 'Wybierz co zmieniasz' });
    this.komunikat = page.locator('.feedback-message');
  }

  /**
   * Komunikat walidacji pola (np. „Podaj uzasadnienie zgłoszenia.”) – treść z danych testu.
   * @param tresc - treść komunikatu
   * @returns lokator komunikatu
   */
  komunikatWalidacji(tresc: string): Locator {
    return this.page.getByRole('main').getByText(tresc, { exact: true });
  }

  /**
   * Komunikat zawierający fragment tekstu (bez rozróżniania wielkości liter) – gdy pełna treść nie jest ustalona (P-18).
   * @param fragment - fragment treści komunikatu
   * @returns lokator komunikatu
   */
  komunikatZFragmentem(fragment: string): Locator {
    return this.page.getByRole('main').getByText(new RegExp(escapujRegex(fragment), 'i'));
  }

  /**
   * Widoczny komunikat o jednej z podanych treści – w formularzu (pod polem) albo u góry ekranu (toast po wysyłce).
   * Ta sama walidacja bywa zgłaszana różnym tekstem zależnie od wartości pola.
   * @param tresci - dopuszczalne pełne treści komunikatu
   * @returns lokator pierwszego widocznego komunikatu
   */
  komunikatJedenZ(tresci: string[]): Locator {
    const [pierwsza = '', ...pozostale] = tresci;
    const komunikat = pozostale.reduce(
      (lokator, tresc) => lokator.or(this.page.getByText(tresc, { exact: true })),
      this.page.getByText(pierwsza, { exact: true }),
    );
    return komunikat.filter({ visible: true }).first();
  }

  /**
   * Opcja listy „Rodzaj zgłoszenia*”, jeśli jest wybrana (pusty lokator, gdy wybrany jest inny rodzaj).
   * @param rodzaj - rodzaj z `RodzajZgloszenia`
   * @returns lokator wybranej opcji
   */
  wybranyRodzaj(rodzaj: RodzajZgloszenia): Locator {
    return this.rodzajZgloszenia.getByRole('option', { name: rodzaj, selected: true });
  }

  /** Formularz jest gotowy po przejściu ekranu i wczytaniu listy rodzajów zgłoszenia. */
  override async expectLoaded(): Promise<void> {
    // Nowe zgłoszenie z dashboardu: `/Request`; z karty jednostki: `/Request?RequestId=0&…`.
    await expect(this.page).toHaveURL(/\/Request(\?|$)/);
    await this.poPrzejsciuEkranu();
    await expect(this.rodzajZgloszenia).toBeVisible();
    await expect(this.przyciskWyslij).toBeVisible();
  }

  /**
   * Najgłębszy kontener z etykietą pola zmiany i podanym elementem (ostatni pasujący div w kolejności dokumentu).
   * Pole wyboru, „Obecna wartość” i „Nowa wartość*” są w różnych kontenerach, więc każdy szukany jest osobno.
   * @param pole - pole z `PoleZmiany`
   * @param element - element, który ma być w kontenerze
   * @returns lokator kontenera
   */
  private kontenerPola(pole: PoleZmiany, element: Locator): Locator {
    return this.page
      .getByRole('main')
      .locator('div')
      .filter({ has: this.page.getByText(pole, { exact: true }) })
      .filter({ has: element })
      .last();
  }

  /**
   * Pole wyboru danej w sekcji „Wybierz co zmieniasz”.
   * @param pole - pole z `PoleZmiany`
   * @returns lokator pola wyboru
   */
  poleWyboru(pole: PoleZmiany): Locator {
    return this.kontenerPola(pole, this.page.getByRole('checkbox')).getByRole('checkbox');
  }

  /**
   * Pole „Nowa wartość*” danej (widoczne po jej zaznaczeniu).
   * @param pole - pole z `PoleZmiany`
   * @returns lokator pola tekstowego
   */
  nowaWartosc(pole: PoleZmiany): Locator {
    const poleNowejWartosci = this.page.getByRole('textbox', { name: 'Nowa wartość*' });
    return this.kontenerPola(pole, poleNowejWartosci).getByRole('textbox', { name: 'Nowa wartość*' });
  }

  /**
   * Pole „Obecna wartość” danej (tylko do odczytu, widoczne po jej zaznaczeniu).
   * @param pole - pole z `PoleZmiany`
   * @returns lokator pola tylko do odczytu
   */
  obecnaWartosc(pole: PoleZmiany): Locator {
    const poleObecnejWartosci = this.page.getByRole('textbox', { disabled: true });
    return this.kontenerPola(pole, poleObecnejWartosci).getByRole('textbox', { disabled: true });
  }

  /**
   * Zaznacza daną w „Wybierz co zmieniasz” i czeka na pole nowej wartości.
   * @param pole - pole z `PoleZmiany`
   * @returns lokator pola „Nowa wartość*”
   */
  async zaznacz(pole: PoleZmiany): Promise<Locator> {
    await this.poleWyboru(pole).check();
    const nowa = this.nowaWartosc(pole);
    await expect(nowa).toBeEditable();
    return nowa;
  }

  /**
   * Zaznacza pole w „Wybierz co zmieniasz” i wpisuje nową wartość.
   * @param pole - pole z `PoleZmiany`
   * @param nowaWartosc - nowa wartość pola
   */
  async zmien(pole: PoleZmiany, nowaWartosc: string): Promise<void> {
    await (await this.zaznacz(pole)).fill(nowaWartosc);
  }

  /**
   * Zaznacza pole i wpisuje tekst znak po znaku (jak użytkownik) – do sprawdzania limitów i masek pola.
   * @param pole - pole z `PoleZmiany`
   * @param tekst - wpisywany tekst
   * @returns lokator pola „Nowa wartość*”
   */
  async wpisz(pole: PoleZmiany, tekst: string): Promise<Locator> {
    const nowa = await this.zaznacz(pole);
    await nowa.pressSequentially(tekst);
    return nowa;
  }

  /**
   * Odpowiada na pytanie „Czy nr MPK ma służyć do ewidencji kosztów?”. Gdy pojawi się pole uzasadnienia kosztów,
   * wypełnia je podanym tekstem.
   * @param kosztowe - true = „Tak”, false = „Nie”
   * @param uzasadnienieKosztow - uzasadnienie kosztów (gdy formularz go wymaga)
   */
  async ustawEwidencjeKosztow(kosztowe: boolean, uzasadnienieKosztow?: string): Promise<void> {
    await (kosztowe ? this.ewidencjaKosztowTak : this.ewidencjaKosztowNie).check();
    const poleKosztow = this.page.getByRole('main').getByRole('textbox', { name: /koszt/i }).filter({ visible: true });
    if (uzasadnienieKosztow && (await poleKosztow.count()) > 0) {
      await poleKosztow.first().fill(uzasadnienieKosztow);
    }
  }

  /**
   * Wpisuje uzasadnienie i wysyła zgłoszenie; czeka, aż aplikacja zapisze zgłoszenie (numer w adresie).
   * @param uzasadnienie - uzasadnienie zgłoszenia (pole obowiązkowe)
   * @returns podgląd wysłanego zgłoszenia (dane wczytują się asynchronicznie – asercje web-first na nie czekają)
   */
  async wyslij(uzasadnienie: string): Promise<PodgladZgloszeniaPage> {
    await this.uzasadnienie.fill(uzasadnienie);
    await this.przyciskWyslij.click();
    // Numer w adresie = zgłoszenie zapisane. Bez pełnego `expectLoaded` – test ma od razu zarejestrować adres do
    // sprzątania (`zgloszeniaDoWycofania`), zanim jakakolwiek asercja podglądu mogłaby przerwać test.
    await expect(this.page).toHaveURL(/RequestId=[1-9]\d*/);
    return new PodgladZgloszeniaPage(this.page);
  }

  /** Próbuje wysłać formularz w obecnym stanie (bez czekania na podgląd) – do testów walidacji. */
  async sprobujWyslac(): Promise<void> {
    await this.przyciskWyslij.click();
  }

  /**
   * Wybiera rodzaj zgłoszenia na nowym formularzu; dla zmiany i likwidacji czeka na pole wyszukiwania jednostki.
   * @param rodzaj - rodzaj z `RodzajZgloszenia`
   */
  async wybierzRodzaj(rodzaj: RodzajZgloszenia): Promise<void> {
    await this.rodzajZgloszenia.selectOption(rodzaj);
    if (rodzaj !== RodzajZgloszenia.Utworzenie) {
      await expect(this.poleJednostki).toBeVisible();
    }
  }

  /**
   * Wpisuje frazę w listę wyboru jednostki (min. 3 znaki). Wyszukiwanie startuje na zdarzenia klawiatury –
   * `fill` i szybkie wpisywanie gubią frazę (debounce, dev 20.11.2026), dlatego tekst jest wpisywany znak po znaku z opóźnieniem.
   * Opcje mają postać „<PS> – <nazwa pełna>” (bez MPK), więc wynik sprawdza się po nazwie albo komunikacie.
   * @param fraza - MPK, PS, O-ZSI albo fragment nazwy
   * @returns lokator widocznych opcji listy
   */
  async wyszukajJednostke(fraza: string): Promise<Locator> {
    await this.poleJednostki.click();
    await this.page
      .getByRole('searchbox', { name: 'Szukaj' })
      .filter({ visible: true })
      .pressSequentially(fraza, { delay: 100 });
    return this.page.getByRole('option').filter({ visible: true });
  }

  /**
   * Wyszukuje jednostkę po MPK i wybiera jedyną opcję; czeka na informację „Wybrana jednostka: … · MPK <mpk>”.
   * @param mpk - MPK główny jednostki technicznej
   */
  async wybierzJednostke(mpk: string): Promise<void> {
    const opcje = await this.wyszukajJednostke(mpk);
    await expect(opcje).toHaveCount(1);
    await opcje.click();
    await expect(this.wybranaJednostka).toContainText(`MPK ${mpk}`);
  }

  /**
   * Dodaje plik jako załącznik zgłoszenia.
   * @param sciezka - ścieżka pliku
   */
  async dodajZalacznik(sciezka: string): Promise<void> {
    await this.poleZalacznika.setInputFiles(sciezka);
  }

  /**
   * Nazwa dodanego załącznika na liście plików formularza.
   * @param nazwaPliku - nazwa pliku z rozszerzeniem
   * @returns lokator nazwy pliku
   */
  zalacznik(nazwaPliku: string): Locator {
    return this.page.getByRole('main').getByText(nazwaPliku, { exact: true });
  }

  /** Klika „Anuluj” i czeka na okno „Anulować zgłoszenie?”. */
  async anuluj(): Promise<void> {
    await this.przyciskAnuluj.click();
    await expect(this.oknoAnulowania).toBeVisible();
  }

  /** W oknie „Anulować zgłoszenie?” wybiera „Wróć do formularza” i czeka na zamknięcie okna. */
  async wrocDoFormularza(): Promise<void> {
    await this.oknoAnulowania.getByRole('button', { name: 'Wróć do formularza' }).click();
    await expect(this.oknoAnulowania).toBeHidden();
  }

  /** W oknie „Anulować zgłoszenie?” wybiera „Anuluj zgłoszenie” (porzuca formularz bez zapisu). */
  async potwierdzAnulowanie(): Promise<void> {
    await this.oknoAnulowania.getByRole('button', { name: 'Anuluj zgłoszenie' }).click();
    await expect(this.oknoAnulowania).toBeHidden();
  }
}

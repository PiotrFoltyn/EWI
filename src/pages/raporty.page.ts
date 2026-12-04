import { expect, type Download, type Locator, type Page } from '@playwright/test';
import { dataIso, KalendarzComponent } from '../components/kalendarz.component';
import { escapujRegex } from '../utils/wzorce';
import { BasePage } from './base.page';

/**
 * Maksymalny czas generowania raportu ad hoc (generowanie asynchroniczne w tle; dev 24.11.2026: 5–25 s, dłużej przy
 * równoległych zleceniach). Tyle samo czekamy na zakończenie wcześniejszego generowania (przycisk zablokowany).
 */
const CZAS_ODPOWIEDZI_AD_HOC = 120_000;

/** Pliki dla odbiorców (raporty standardowe) – tekst kolumny „Raport” dokładnie jak w aplikacji. */
export enum RaportStandardowy {
  Temat5013 = 'Temat 5013 – pełny wykaz jednostek',
  MpkDict = 'MPK_DICT – pełna historia jednostek',
  ZmianyOzsi = 'Plik zmian dla O-ZSI',
}

/** Filtr raportu ad hoc wybierany z listy z wyszukiwarką (etykieta pola dokładnie jak na ekranie). */
export enum FiltrAdHoc {
  NazwaPelna = 'Nazwa pełna',
  Ps = 'PS',
  Mpk = 'MPK',
  Ozsi = 'O-ZSI',
}

/** Liczniki sekcji „Statystyki zdarzeń parametryzacyjnych” (tytuł kafelka dokładnie jak na ekranie). */
export enum LicznikStatystyk {
  Razem = 'Razem zdarzeń',
  Nowe = 'Nowe jednostki (W)',
  Aktualizacje = 'Aktualizacje danych (A)',
  Zamkniete = 'Zamknięte jednostki (U)',
}

/** Kolumny tabeli statystyk zdarzeń (kolejność jak na ekranie). */
export enum KolumnaStatystyk {
  TypJednostki = 0,
  TypWSlownikuSap = 1,
  Nowe = 2,
  Aktualizacje = 3,
  Zamkniete = 4,
  Razem = 5,
}

/**
 * Filtry raportu ad hoc wybierane z listy z wyszukiwarką – wartość jest wpisywana w „Szukaj” i wybierana jest opcja
 * zaczynająca się od niej. Pominięty filtr = bez zawężenia.
 */
export interface FiltryAdHoc {
  nazwaPelna?: string;
  ps?: string;
  mpk?: string;
  ozsi?: string;
}

/** Etykieta pola na ekranie dla każdego filtra z `FiltryAdHoc`. */
const ETYKIETA_FILTRA: Record<keyof FiltryAdHoc, FiltrAdHoc> = {
  nazwaPelna: FiltrAdHoc.NazwaPelna,
  ps: FiltrAdHoc.Ps,
  mpk: FiltrAdHoc.Mpk,
  ozsi: FiltrAdHoc.Ozsi,
};

/** Ustawienia raportu ad hoc – obie daty obowiązywania są wymagane przez aplikację do aktywacji „Generuj raport”. */
export interface UstawieniaRaportuAdHoc {
  dataOd: Date;
  dataDo: Date;
  filtry?: FiltryAdHoc;
}

/** Wynik generowania raportu ad hoc – plik albo komunikat (np. brak danych). */
export interface WynikRaportuAdHoc {
  pobranie: Download | null;
  komunikat: string | null;
}

/**
 * Ekran „Raporty” (`/EWI/Reports`): pliki dla odbiorców (Generuj / Pobierz), pliki z poprzednich dni, zaplanowane
 * generowania, statystyki zdarzeń parametryzacyjnych (W / A / U) i raport ad hoc.
 * Użytkownik podstawowy widzi te pliki jako „Raporty standardowe” – tylko „Pobierz”, bez „Generuj”.
 * Raport ad hoc to zestawienie zmian jednostek w okresie „Data obowiązywania od–do” zawężone filtrami.
 */
export class RaportyPage extends BasePage {
  readonly tabelaPlikow: Locator;
  /** „Generuj raport” karty „Raport ad hoc” (Administrator) – generuje plik bez pobierania. */
  readonly przyciskGenerujAdHoc: Locator;
  /** Tytuł sekcji „Raport ad hoc” (raport własny użytkownika). */
  readonly tytulRaportuAdHoc: Locator;
  /**
   * Wiersz stanu ostatniego raportu ad hoc (wspólny dla wszystkich użytkowników): „Ostatni raport ad hoc: <plik> –
   * N wierszy, <data godzina>, <login>” albo „Ostatni raport ad hoc nie powstał (<data godzina>): <komunikat>”.
   */
  readonly ostatniRaportAdHoc: Locator;
  /** „Pobierz” ostatniego raportu ad hoc. */
  readonly przyciskPobierzAdHoc: Locator;
  /**
   * Status trwającego generowania (globalny, także po przeładowaniu ekranu): „Raport ad hoc jest generowany
   * (zlecono <data godzina>, <login>). Możesz opuścić stronę – plik pojawi się tutaj.” (dev 24.11.2026).
   */
  readonly statusGenerowaniaAdHoc: Locator;
  /** Komunikat platformy OutSystems (Feedback Message) – `.feedback-message` bez stałej roli dostępności. */
  readonly komunikat: Locator;
  /** Informacja „Stan na dzień: RRRR-MM-DD” nad plikami dla odbiorców (dev 23.11.2026 – tylko do odczytu, dziś). */
  readonly stanNaDzien: Locator;
  /** Tytuł sekcji „Statystyki zdarzeń parametryzacyjnych” (Administrator). */
  readonly tytulStatystyk: Locator;
  /** Sekcja statystyk: okres, typ jednostki, liczniki W / A / U, tabela i „Eksportuj do Excela”. */
  readonly sekcjaStatystyk: Locator;
  readonly okresOd: KalendarzComponent;
  readonly okresDo: KalendarzComponent;
  /** Lista „Typ jednostki” statystyk (bez nazwy dostępności – jedyna lista z opcją „Wszystkie typy”). */
  readonly typJednostkiStatystyk: Locator;
  readonly przyciskWyszukajStatystyki: Locator;
  readonly przyciskEksportujStatystyki: Locator;
  /** Tabela statystyk (Typ jednostki, Typ w słowniku SAP, W, A, U, Razem) – wiersze danych z wierszem „Suma”. */
  readonly wierszeStatystyk: Locator;
  private readonly sekcjaAdHoc: Locator;

  /**
   * @param page - strona z zalogowanym użytkownikiem
   */
  constructor(page: Page) {
    super(page);
    const main = page.getByRole('main');
    // Nagłówki zależą od roli (Administrator: „Wygenerowano (data, osoba)”, Użytkownik: „Wygenerowano”), a siatka
    // „Pliki z poprzednich dni” ma te same kolumny – tabelę plików wyróżnia wiersz MPK_DICT (nie ma go w plikach nocnych).
    this.tabelaPlikow = main
      .getByRole('grid')
      .filter({ has: page.getByRole('gridcell', { name: RaportStandardowy.MpkDict, exact: true }) });
    this.tytulRaportuAdHoc = main.getByText('Raport ad hoc', { exact: true });
    this.komunikat = page.locator('.feedback-message');
    // Karta „Raport ad hoc” Administratora to karta OutSystems UI bez roli – zawężamy przez kartę z „Generuj raport”.
    // Użytkownik podstawowy ma inną kartę („Własny raport”, „Generuj i pobierz raport”) – metody ad hoc jej nie obsługują.
    this.sekcjaAdHoc = main
      .locator('.card')
      .filter({ has: page.getByRole('button', { name: 'Generuj raport', exact: true }) });
    this.przyciskGenerujAdHoc = this.sekcjaAdHoc.getByRole('button', { name: 'Generuj raport', exact: true });
    this.ostatniRaportAdHoc = this.sekcjaAdHoc.getByText(/^Ostatni raport ad hoc/);
    this.przyciskPobierzAdHoc = this.sekcjaAdHoc.getByRole('button', { name: 'Pobierz', exact: true });
    this.statusGenerowaniaAdHoc = this.sekcjaAdHoc.getByText(/^Raport ad hoc jest generowany/);
    this.stanNaDzien = main.getByText(/^Stan na dzień: \d{2}-\d{2}-\d{4}$/).first();
    this.tytulStatystyk = main.getByText('Statystyki zdarzeń parametryzacyjnych', { exact: true });
    // Sekcja bez roli – najgłębszy kontener z tytułem i licznikiem „Razem zdarzeń”.
    this.sekcjaStatystyk = main
      .locator('div')
      .filter({ has: this.tytulStatystyk })
      .filter({ has: page.getByText(LicznikStatystyk.Razem, { exact: true }) })
      .last();
    this.okresOd = new KalendarzComponent(page, this.sekcjaStatystyk.getByRole('combobox', { name: 'Okres od*' }));
    this.okresDo = new KalendarzComponent(page, this.sekcjaStatystyk.getByRole('combobox', { name: 'Okres do*' }));
    this.typJednostkiStatystyk = this.sekcjaStatystyk
      .getByRole('combobox')
      .filter({ has: page.getByRole('option', { name: 'Wszystkie typy' }) });
    this.przyciskWyszukajStatystyki = this.sekcjaStatystyk.getByRole('button', { name: 'Wyszukaj', exact: true });
    this.przyciskEksportujStatystyki = this.sekcjaStatystyk.getByRole('button', { name: /^Eksportuj do Excela/ });
    this.wierszeStatystyk = this.sekcjaStatystyk
      .getByRole('grid')
      .getByRole('row')
      .filter({ has: page.getByRole('gridcell') });
  }

  /**
   * Wartość licznika statystyk (element za tytułem kafelka, np. „24” po „Razem zdarzeń”).
   * @param licznik - licznik z `LicznikStatystyk`
   * @returns lokator wartości
   */
  licznikStatystyk(licznik: LicznikStatystyk): Locator {
    return this.sekcjaStatystyk.getByText(licznik, { exact: true }).locator('xpath=following-sibling::*[1]');
  }

  /**
   * Wiersz tabeli statystyk dla typu jednostki (np. „Jednostka techniczna”, „Suma”).
   * @param typ - tekst kolumny „Typ jednostki”
   * @returns lokator wiersza
   */
  wierszStatystyk(typ: string): Locator {
    return this.wierszeStatystyk.filter({
      has: this.page.getByRole('gridcell', { name: typ, exact: true }),
    });
  }

  /**
   * Komórka wiersza tabeli statystyk.
   * @param wiersz - wiersz z `wierszStatystyk`
   * @param kolumna - kolumna z `KolumnaStatystyk`
   * @returns lokator komórki
   */
  komorkaStatystyk(wiersz: Locator, kolumna: KolumnaStatystyk): Locator {
    return wiersz.getByRole('gridcell').nth(kolumna);
  }

  /**
   * Ustawia okres i typ jednostki statystyk i klika „Wyszukaj”. Nie czeka na wynik – test sprawdza liczniki.
   * @param ustawienia - okres (daty pomijane = bez zmiany) i opcja listy „Typ jednostki”
   */
  async pokazStatystyki(ustawienia: { od?: Date; do?: Date; typ?: string }): Promise<void> {
    if (ustawienia.od) {
      await this.okresOd.ustaw(ustawienia.od);
    }
    if (ustawienia.do) {
      await this.okresDo.ustaw(ustawienia.do);
    }
    if (ustawienia.typ) {
      await this.typJednostkiStatystyk.selectOption(ustawienia.typ);
    }
    await this.przyciskWyszukajStatystyki.click();
  }

  /**
   * Eksportuje statystyki („Eksportuj do Excela”).
   * @returns pobrany plik xlsx
   */
  async eksportujStatystyki(): Promise<Download> {
    const [pobranie] = await Promise.all([
      this.page.waitForEvent('download', { timeout: 60_000 }),
      this.przyciskEksportujStatystyki.click(),
    ]);
    return pobranie;
  }

  /** Ekran jest gotowy po zakończeniu przejścia i wczytaniu listy plików dla odbiorców. */
  override async expectLoaded(): Promise<void> {
    await expect(this.page).toHaveTitle('Raporty');
    await this.poPrzejsciuEkranu();
    await expect(this.tabelaPlikow.getByRole('row').nth(1)).toBeVisible();
  }

  /**
   * Wiersz raportu standardowego na liście plików dla odbiorców.
   * @param raport - raport z `RaportStandardowy`
   * @returns lokator wiersza
   */
  wierszRaportu(raport: RaportStandardowy): Locator {
    return this.tabelaPlikow.getByRole('row').filter({ hasText: raport });
  }

  /**
   * Komórka „Wygenerowano (data, osoba)” raportu, np. „2026-11-18 10:46 · login”.
   * @param raport - raport z `RaportStandardowy`
   * @returns lokator komórki
   */
  wygenerowano(raport: RaportStandardowy): Locator {
    return this.wierszRaportu(raport).getByRole('gridcell').nth(2);
  }

  /**
   * Generuje raport standardowy „Teraz” przez okno „Generowanie pliku …” i czeka na zamknięcie okna.
   * Okno ma domyślnie zaznaczone „Po wygenerowaniu wyślij plik na skrzynkę Alnovy” – to wysyłka do systemu zewnętrznego,
   * więc metoda ZAWSZE ją odznacza (testy nie mogą wysyłać plików do Alnovy).
   * Nie czeka na koniec generowania – test sprawdza kolumnę „Wygenerowano”.
   * @param raport - raport z `RaportStandardowy`
   */
  async generuj(raport: RaportStandardowy): Promise<void> {
    await this.wierszRaportu(raport).getByRole('button', { name: 'Generuj' }).click();
    const okno = this.page.getByRole('dialog').filter({ hasText: 'Generowanie pliku' });
    await expect(okno).toBeVisible();
    await okno.getByRole('radio', { name: 'Teraz' }).check();
    // Jedyny checkbox w oknie (bez nazwy dostępności) – „wyślij plik na skrzynkę Alnovy”.
    const wysylkaDoAlnovy = okno.getByRole('checkbox');
    await wysylkaDoAlnovy.uncheck();
    await expect(wysylkaDoAlnovy).not.toBeChecked();
    await okno.getByRole('button', { name: 'Generuj', exact: true }).click();
    await expect(okno).toBeHidden();
  }

  /** Okno „Generowanie pliku …” (Generuj teraz / zaplanuj; wysyłka do Alnovy). */
  get oknoGenerowania(): Locator {
    return this.page.getByRole('dialog').filter({ hasText: 'Generowanie pliku' });
  }

  /**
   * Wiersze tabeli „Zaplanowane generowania” (Plik, Termin wygenerowania „RRRR-MM-DD, GG:MM”, Wysyłka do Alnovy,
   * Zaplanował(a), Akcje „Edytuj” / „Anuluj plan”) z nazwą raportu. Sekcja bez roli – najgłębszy kontener z tytułem
   * sekcji i tabelą (dev 24.11.2026).
   * @param raport - raport z `RaportStandardowy` (kolumna „Plik”)
   * @returns lokator wierszy planów raportu
   */
  planyGenerowania(raport: RaportStandardowy): Locator {
    return this.page
      .getByRole('main')
      .locator('div')
      .filter({ has: this.page.getByText('Zaplanowane generowania', { exact: true }) })
      .filter({ has: this.page.getByRole('grid') })
      .last()
      .getByRole('row')
      .filter({ has: this.page.getByRole('gridcell', { name: raport, exact: true }) });
  }

  /**
   * Komunikat po zapisaniu planu (rola `status`, tytuł i treść bez spacji w tekście): „Zaplanowano generowanie<raport> zostanie wygenerowany <RRRR-MM-DD>
   * o <GG:MM> według stanu na <RRRR-MM-DD>.” (dev 24.11.2026).
   */
  get komunikatPlanu(): Locator {
    return this.page
      .getByRole('main')
      .getByRole('status')
      .filter({ hasText: /^Zaplanowano generowanie/ });
  }

  /**
   * W oknie „Generowanie pliku” wybiera „Zaplanuj na wybrany termin”, ustawia „Data wygenerowania*”, „Godzina*”
   * (pominięta = domyślna z listy) i – dla pliku Zmiany OZSI – „Okres zmian od/do”, po czym klika
   * „Zaplanuj generowanie”. Wysyłkę do Alnovy ZAWSZE odznacza (jak `generuj`). Nie czeka na wynik – test sprawdza plan
   * albo walidację.
   * @param raport - raport z `RaportStandardowy`
   * @param plan - data, godzina („GG:00” z listy) i okres zmian (tylko Zmiany OZSI)
   */
  async zaplanuj(
    raport: RaportStandardowy,
    plan: { data: Date; godzina?: string; okresZmian?: { od: Date; do: Date } },
  ): Promise<void> {
    await this.wierszRaportu(raport).getByRole('button', { name: 'Generuj' }).click();
    const okno = this.oknoGenerowania;
    await expect(okno).toBeVisible();
    await okno.getByRole('radio', { name: 'Zaplanuj na wybrany termin' }).check();
    const wysylkaDoAlnovy = okno.getByRole('checkbox');
    await wysylkaDoAlnovy.uncheck();
    await expect(wysylkaDoAlnovy).not.toBeChecked();
    const kalendarz = new KalendarzComponent(this.page, okno.getByRole('combobox', { name: 'Data wygenerowania*' }));
    await kalendarz.otworzNaMiesiacu(plan.data);
    // Dzień zablokowany (np. data w przeszłości) to też poprawna reakcja – wtedy zamyka kalendarz bez wyboru.
    if (await kalendarz.dzien(plan.data).isEnabled()) {
      await kalendarz.dzien(plan.data).click();
    } else {
      await this.page.keyboard.press('Escape');
    }
    if (plan.godzina) {
      await okno.getByRole('combobox', { name: 'Godzina*' }).selectOption(plan.godzina);
    }
    if (plan.okresZmian) {
      await new KalendarzComponent(this.page, okno.getByRole('combobox', { name: 'Okres zmian od*' })).ustaw(
        plan.okresZmian.od,
      );
      await new KalendarzComponent(this.page, okno.getByRole('combobox', { name: 'Okres zmian do*' })).ustaw(
        plan.okresZmian.do,
      );
    }
    await okno.getByRole('button', { name: 'Zaplanuj generowanie', exact: true }).click();
  }

  /**
   * Anuluje plan generowania („Anuluj plan” w wierszu), akceptuje natywne potwierdzenie przeglądarki („Czy na pewno
   * anulować zaplanowane generowanie?”) i czeka na zniknięcie wiersza.
   * @param plan - wiersz z `planyGenerowania`
   */
  async anulujPlan(plan: Locator): Promise<void> {
    this.page.once('dialog', (potwierdzenie) => void potwierdzenie.accept());
    await plan.getByRole('link', { name: 'Anuluj plan' }).click();
    await expect(plan).toHaveCount(0);
  }

  /**
   * Pobiera ostatnio wygenerowany plik raportu standardowego (akcja „Pobierz”).
   * @param raport - raport z `RaportStandardowy`
   * @returns pobranie (plik zapisuje test – `saveAs` do katalogu wyników testu)
   */
  async pobierz(raport: RaportStandardowy): Promise<Download> {
    const [pobranie] = await Promise.all([
      this.page.waitForEvent('download', { timeout: 120_000 }),
      this.wierszRaportu(raport).getByRole('link', { name: 'Pobierz' }).click(),
    ]);
    return pobranie;
  }

  /**
   * Lista wyboru filtra raportu ad hoc (przycisk „Select an option” w kontenerze etykiety – wszystkie listy mają tę samą
   * nazwę dostępności). TODO [ZAŁOŻENIE]: zastąpić `data-testid` po dodaniu w OutSystems.
   * @param filtr - filtr z `FiltrAdHoc`
   * @returns lokator przycisku listy
   */
  poleFiltra(filtr: FiltrAdHoc): Locator {
    // Najgłębszy kontener z etykietą i listą = ostatni pasujący div w kolejności dokumentu.
    return this.sekcjaAdHoc
      .locator('div')
      .filter({ has: this.page.getByText(filtr, { exact: true }) })
      .filter({ has: this.page.getByRole('button', { name: 'Select an option' }) })
      .last()
      .getByRole('button', { name: 'Select an option' });
  }

  /**
   * Wybiera wartość filtra: rozwija listę, wpisuje wartość w „Szukaj” (min. 3 znaki) i klika opcję zaczynającą się
   * od tej wartości (opcje PS / O-ZSI mogą zawierać po wartości nazwę jednostki).
   * @param filtr - filtr z `FiltrAdHoc`
   * @param wartosc - wartość do wybrania
   */
  async wybierzFiltr(filtr: FiltrAdHoc, wartosc: string): Promise<void> {
    await this.poleFiltra(filtr).click();
    await this.page.getByRole('searchbox', { name: 'Szukaj' }).filter({ visible: true }).fill(wartosc);
    await this.page
      .getByRole('option')
      .filter({ visible: true, hasText: new RegExp(`^\\s*${escapujRegex(wartosc)}(\\s|$)`) })
      .first()
      .click();
    await expect(this.poleFiltra(filtr)).toContainText(wartosc);
  }

  /**
   * Kalendarz pola daty obowiązywania raportu ad hoc.
   * @param indeksPola - 0 = „Data obowiązywania od”, 1 = „Data obowiązywania do”
   * @returns komponent kalendarza
   */
  kalendarz(indeksPola: number): KalendarzComponent {
    return new KalendarzComponent(
      this.page,
      this.sekcjaAdHoc.getByRole('combobox', { name: 'Wybierz datę' }).nth(indeksPola),
    );
  }

  /**
   * Ustawia filtry i daty raportu ad hoc, uruchamia „Generuj raport” i czeka na wynik generowania w tle:
   * „Raport ad hoc jest generowany (zlecono …)” → „Ostatni raport ad hoc: Raport ad hoc <od>-<do>.xlsx – N wierszy, …”
   * (wtedy pobiera plik „Pobierz”) albo „Ostatni raport ad hoc nie powstał (…): <komunikat>” / komunikat platformy
   * (wtedy zwraca jego treść). Generowanie jest globalne – w trakcie cudzego zlecenia „Generuj raport” jest zablokowany,
   * więc metoda najpierw czeka na odblokowanie przycisku. Brak wyniku w `CZAS_ODPOWIEDZI_AD_HOC` = błąd.
   * Wiersz „Ostatni raport ad hoc” jest wspólny (ostatnie zlecenie dowolnego użytkownika, doczytywany ok. 0,4 s po
   * wejściu na ekran – dev 24.11.2026), dlatego wynik musi różnić się od stanu sprzed kliknięcia.
   * @param ustawienia - daty obowiązywania i filtry
   * @returns pobrany plik albo komunikat o braku raportu
   */
  async generujAdHoc(ustawienia: UstawieniaRaportuAdHoc): Promise<WynikRaportuAdHoc> {
    for (const [filtr, wartosc] of Object.entries(ustawienia.filtry ?? {}) as [keyof FiltryAdHoc, string?][]) {
      if (wartosc) {
        await this.wybierzFiltr(ETYKIETA_FILTRA[filtr], wartosc);
      }
    }
    await this.kalendarz(0).ustaw(ustawienia.dataOd);
    await this.kalendarz(1).ustaw(ustawienia.dataDo);
    await expect(this.przyciskGenerujAdHoc).toBeEnabled({ timeout: CZAS_ODPOWIEDZI_AD_HOC });
    // Stan sprzed generowania – wybór dat trwa dłużej niż doczytanie wiersza, więc jest już na ekranie (jeśli istnieje).
    const poprzedni = (await this.ostatniRaportAdHoc.count()) > 0 ? await this.ostatniRaportAdHoc.innerText() : null;
    const nowyStan = this.ostatniRaportAdHoc.filter(poprzedni ? { hasNotText: poprzedni } : {});
    // Nowy raport rozpoznajemy po nazwie pliku z okresem („Raport ad hoc RRRR-MM-DD-RRRR-MM-DD.xlsx”, dev 24.11.2026).
    const okres = `${dataIso(ustawienia.dataOd)}-${dataIso(ustawienia.dataDo)}`;
    const nowyRaport = nowyStan.filter({
      hasText: new RegExp(`^Ostatni raport ad hoc: Raport ad hoc ${escapujRegex(okres)}\\.xlsx`),
    });
    const prefiksNiePowstal = /^Ostatni raport ad hoc nie powstał \([^)]*\): /;
    const raportNiePowstal = nowyStan.filter({ hasText: prefiksNiePowstal });
    await this.przyciskGenerujAdHoc.click();
    // Zlecenie przyjęte: status „jest generowany” zastępuje wiersz stanu (albo generowanie skończyło się od razu).
    await expect(this.statusGenerowaniaAdHoc.or(nowyStan).or(this.komunikat).first()).toBeVisible();
    await expect(this.statusGenerowaniaAdHoc).toBeHidden({ timeout: CZAS_ODPOWIEDZI_AD_HOC });
    await expect(nowyRaport.or(raportNiePowstal).or(this.komunikat).first()).toBeVisible();
    if (await raportNiePowstal.isVisible()) {
      return { pobranie: null, komunikat: (await raportNiePowstal.innerText()).replace(prefiksNiePowstal, '') };
    }
    if (await this.komunikat.first().isVisible()) {
      return { pobranie: null, komunikat: await this.komunikat.first().innerText() };
    }
    const [pobranie] = await Promise.all([this.page.waitForEvent('download'), this.przyciskPobierzAdHoc.click()]);
    return { pobranie, komunikat: null };
  }
}

import type { UstawieniaFiltrow } from '../../components/panel-filtrow.component';
import type { DaneNowejJednostki } from '../../pages/zgloszenie.page';

/** Dane stałe wspólne dla scenariuszy zgłoszeń (TS_14 – TS_16). */
export interface DaneZgloszen {
  /** Filtry Rejestru do wyboru aktywnej jednostki technicznej bez otwartego zgłoszenia. */
  filtryAktywnejJt: UstawieniaFiltrow;
  /** Filtry Rejestru dla zlikwidowanej jednostki technicznej. */
  filtryZlikwidowanejJt: UstawieniaFiltrow;
  komunikatWyslania: string;
  /** Komunikat walidacji pustego „Uzasadnienie zgłoszenia*”. */
  komunikatBrakuUzasadnienia: string;
  /** Pole w sekcji „Zmiany do wprowadzenia” dla zmiany nazwy krótkiej. */
  poleZmianyNazwyKrotkiej: string;
}

/** Kryterium wyszukiwania jednostki w formularzu zgłoszenia (TC-75). */
export interface KryteriumWyszukiwania {
  /** Nazwa kryterium w tytule testu, np. „PS”. */
  nazwa: string;
  fraza: string;
}

/** Dane stałe TS_13 – zgłoszenie zmiany danych jednostki technicznej (Użytkownik podstawowy). */
export interface DaneTs13 extends DaneZgloszen {
  komunikatBrakuZmian: string;
  /** Komunikaty błędnego kodu pocztowego: pod polem (np. „02515”) albo toast po wysyłce (np. „02-51A”). */
  komunikatyKoduPocztowego: string[];
  /** Komunikat listy wyboru jednostki bez wyników. */
  komunikatBrakuWynikow: string;
  /** Za ile dni od dziś ma obowiązywać zmiana (zgłoszenia z datą przyszłą). */
  dniDoZmiany: number;
  /** Nazwy pól w sekcji „Zmiany do wprowadzenia” podglądu zgłoszenia. */
  poleWPodgladzie: {
    nazwaPelna: string;
    nazwaDluga: string;
    /** Wiersz zmiany ulicy, numeru budynku i lokalu (wartość „<przedrostek> <ulica> <nr>”). */
    adresUlicaINumer: string;
    /** Wiersz zmiany kodu i miejscowości (wartość „<kod> <miasto>”). */
    adresKodIMiejscowosc: string;
  };
  /**
   * Nowy adres siedziby – zmieniane ulica, nr budynku i kod; przedrostek i miasto to wartości obecne JT na dev.
   * Nr budynku pochodzi z buildera zgłoszenia (unikalny w każdym przebiegu).
   */
  tc72: { przedrostek: string; miasto: string; ulica: string; kodPocztowy: string };
  /** Jednostka techniczna o znanych identyfikatorach (tylko odczyt – wyszukiwanie bez wysyłki). */
  tc75: { nazwaPelna: string; kryteria: KryteriumWyszukiwania[]; informacjaPodPolem: string };
  tc76: { mpkKoc: string };
  tc78: { limit: number };
  tc79: { limit: number };
  /** Początek nazwy z cudzysłowem i fragment oczekiwanego komunikatu błędu ([ZAŁOŻENIE] – brak treści w źródłach). */
  tc80: { nazwaZCudzyslowem: string; komunikatCudzyslowu: string };
  tc81: { nazwaZeZnakamiSpecjalnymi: string };
  tc85: { kodyNiezgodneZMaska: string[] };
  /** Pliki z `src/data/pliki`. */
  tc86: { plik: string };
  /** Niedozwolony załącznik (ładuje się) i komunikat blokady wysyłki (toast, dev 25.11.2026). */
  tc87: { plik: string; komunikatFormatu: string };
}

/** Dane stałe TS_17 – ograniczenia składania zgłoszeń zmiany i likwidacji. */
export interface DaneTs17 {
  filtryAktywnejJt: UstawieniaFiltrow;
  /** Aktywna KOC (tylko odczyt). */
  mpkKoc: string;
  dniDoZmiany: number;
  dniDoLikwidacji: number;
  /** Komunikat przy drugim zgłoszeniu – `{numer}` = numer otwartego zgłoszenia (RequestId). */
  komunikatOtwartegoZgloszenia: string;
  /** Adres formularza zmiany z wybraną jednostką (P-71) – `{id}` = UnitId z adresu karty. */
  adresFormularzaZmiany: string;
  /** Komunikat formularza otwartego adresem z jednostką niedostępną dla roli (TC-118). */
  komunikatBrakuJednostki: string;
  /** Wzorzec (bez rozróżniania wielkości liter) nazw akcji edycji danych jednostki. */
  wzorzecAkcjiEdycji: string;
}

/** Dane stałe TS_18 – przejęcie zgłoszenia ze wspólnej puli. */
export interface DaneTs18 {
  filtryAktywnejJt: UstawieniaFiltrow;
  typJednostkiJt: string;
  dniDoZmiany: number;
  dniDoLikwidacji: number;
  komentarzZwrotu: string;
  /** Wartości kolumny „Czas obsługi [dni]” kolejki. */
  czasObslugiNieprzejetego: string;
  czasObslugiPrzejetegoDzis: string;
  tc130: { status: string; rodzaj: string };
}

/** Dane stałe TS_14 – zgłoszenie zmiany KOC, SJO i Pionu (role „Zgłaszający KOC/SJO/Pion”). */
export interface DaneTs14 extends DaneZgloszen {
  /** Typ jednostki technicznej w podglądzie zgłoszenia (TC-97). */
  typJednostkiJt: string;
  /** Liczba dni w przyszłość dla „Zmiana obowiązuje od”. */
  dniDoZmiany: number;
  /** Opcje listy „Rodzaj zgłoszenia*” w kolejności z aplikacji (dev 25.11.2026). */
  rodzajeZgloszenia: string[];
  /** Pole w „Zmiany do wprowadzenia” dla nazwy długiej (podgląd nazywa ją „Nazwa”). */
  poleWPodgladzieNazwyDlugiej: string;
  /** Typy jednostek zmienianych przez „Zgłaszający KOC/SJO/Pion” – filtry Rejestru i typ w podglądzie. */
  jednostki: Record<'koc' | 'sjo' | 'pion', { filtry: UstawieniaFiltrow; typWPodgladzie: string }>;
  /** KOC typu „Departament” → „Biuro”: filtr Rejestru i fragment podpowiedzi „i” (P-20). */
  tc91: { nowyTyp: string; fragmentPodpowiedzi: string };
  /** SJO z MPK na literę Z – dodanie jednostki wewnętrznej. */
  tc94: { filtry: UstawieniaFiltrow };
  /** KOC z MPK na literę Y – bez jednostek wewnętrznych. */
  tc96: { filtry: UstawieniaFiltrow };
  /** Oddział (typ niedozwolony dla roli) i KOC (dozwolony) – wyszukiwarka formularza zmiany. */
  tc399: { filtryOddzialu: UstawieniaFiltrow; filtryKoc: UstawieniaFiltrow };
}

/** Dane stałe TS_15 – zmiana przeznaczenia MPK jednostki technicznej (akceptacja kosztów). */
export interface DaneTs15 extends DaneZgloszen {
  /** Filtry Rejestru dla aktywnej JT kosztowej (TC-101) – zablokowane: filtr „Rodzaj MPK” bez kodu „W”. */
  filtryJtKosztowej: UstawieniaFiltrow;
  /** Powód odrzucenia kosztów wpisywany przez akceptującego (TC-105). */
  komentarzOdrzucenia: string;
  /** Komunikat walidacji pustego „Komentarz dla zgłaszającego” w oknie „Odrzucić koszty?” (TC-104). */
  komunikatBrakuKomentarza: string;
  /** Jedyne akcje akceptującego po pobraniu zgłoszenia do obsługi (TC-103). */
  akcjeAkceptujacego: string[];
}

/** Dane stałe TS_16 – zgłoszenie likwidacji. */
export interface DaneTs16 extends DaneZgloszen {
  /** Liczba dni w przyszłość dla daty likwidacji (TC-107, TC-114). */
  dniDoLikwidacji: number;
  /** Likwidacja KOC / SJO / Pionu (TC-108 – TC-110): filtry Rejestru i typ w podglądzie. */
  jednostki: Record<'koc' | 'sjo' | 'pion', { filtry: UstawieniaFiltrow; typWPodgladzie: string }>;
  /** KOC z literą Z i aktywną jednostką wewnętrzną; fragment komunikatu o jednostkach podrzędnych (P-25). */
  tc116: { filtry: UstawieniaFiltrow; fragmentKomunikatu: string };
}

/** Dane stałe TS_19 – weryfikacja zgłoszenia zmiany i likwidacji (Administrator). */
export interface DaneTs19 {
  filtryAktywnejJt: UstawieniaFiltrow;
  /** Za ile dni od dziś ma obowiązywać zmiana. */
  dniDoZmiany: number;
  /** Za ile dni od dziś ma nastąpić likwidacja. */
  dniDoLikwidacji: number;
  /** Nazwy pól w kolumnie „Pole” sekcji „Zmiany do wprowadzenia”. */
  poleWPodgladzie: { nazwaDluga: string; adresUlicaINumer: string };
  /** Nowa ulica siedziby (nr budynku z buildera – unikalny). */
  nowaUlica: string;
  /** Prezentacja pustej wartości na podglądzie. */
  brakWartosci: string;
  /** Oznaczenie w kolumnie „Pole w SAP”, że zmiana dotyczy też jednostki statystycznej ([ZAŁOŻENIE] – „Dotyczy rekordów”). */
  znacznikJednostkiStatystycznej: string;
  /** Etykiety pól sekcji „Dane zgłoszenia”. */
  etykiety: { zmianaObowiazujeOd: string; dataLikwidacji: string; uzasadnienie: string; akceptacjaKosztow: string };
  /** Plik z `src/data/pliki` dodawany jako załącznik. */
  plikZalacznika: string;
  /** Akcje dostępne administratorowi po przejęciu (kolejność bez znaczenia). */
  akcjeDecyzji: string[];
  /** Tekst gestu edycji (TC-136). */
  tekstEdycji: string;
  tc133: { jo2: string[]; oznaczenieDatyWiazacej: string };
  tc134: { filtryAktywnegoPionu: UstawieniaFiltrow; jo2: string[] };
  tc135: { komunikat: string; statusAkceptacji: string };
}

/** Dane stałe TS_20 – zwrot zgłoszenia do poprawy i ponowne wysłanie. */
export interface DaneTs20 {
  filtryAktywnejJt: UstawieniaFiltrow;
  /** Za ile dni od dziś ma obowiązywać zmiana. */
  dniDoZmiany: number;
  /** Komentarz administratora przy zwrocie (treść z przypadku TC-139). */
  komentarzZwrotu: string;
  /** Komunikat okna zwrotu przy pustym komentarzu. */
  komunikatBrakuKomentarza: string;
  /** Komunikat walidacji pustego „Uzasadnienie zgłoszenia*”. */
  komunikatBrakuUzasadnienia: string;
  /** Komunikat po „Wyślij ponownie”. */
  komunikatWyslaniaPonownie: string;
  /** Prezentacja pustej wartości na podglądzie (np. „Obsługuje —”). */
  brakWartosci: string;
  /** Zdarzenia „Historii zgłoszenia” w kolejności obiegu złożenie → przejęcie → zwrot → ponowne wysłanie. */
  zdarzeniaHistorii: { zlozenie: string; przejecie: string; zwrot: string; ponowneWyslanie: string };
  /** Akcje zgłaszającego przy zgłoszeniu zwróconym do poprawy. */
  akcjeZglaszajacego: string[];
}

/** Dane stałe TS_21 – odrzucenie zgłoszenia. */
export interface DaneTs21 {
  filtryAktywnejJt: UstawieniaFiltrow;
  dniDoZmiany: number;
  dniDoLikwidacji: number;
  uzasadnienieOdrzucenia: string;
  /** Komunikat okna odrzucenia przy pustym komentarzu. */
  komunikatBrakuKomentarza: string;
  /** Komunikat po odrzuceniu. */
  komunikatOdrzucenia: string;
  /** Zdarzenie „Historii zgłoszenia” przy odrzuceniu. */
  zdarzenieOdrzucenia: string;
  statusJednostkiAktywna: string;
}

/** Dane stałe TS_22 – akceptacja zgłoszenia i realizacja zmiany lub likwidacji. */
export interface DaneTs22 {
  filtryAktywnejJt: UstawieniaFiltrow;
  filtryZlikwidowanejJt: UstawieniaFiltrow;
  /** Data zmiany „dziś” (TC-154) i przyszła (TC-155) – dni od dziś. */
  dniDoZmianyBiezacej: number;
  dniDoZmianyPrzyszlej: number;
  dniDoLikwidacji: number;
  /** Rodzaj wpisu historii zmian jednostki po realizacji zmiany. */
  rodzajZmianyDanych: string;
  /** Fragment rodzaju wpisu historii zmian po likwidacji ([ZAŁOŻENIE] – niezweryfikowane). */
  fragmentRodzajuLikwidacji: string;
  statusJednostkiAktywna: string;
  statusJednostkiZlikwidowana: string;
  /** Status jednostki ze zmianą z datą przyszłą ([FIG] statusy jednostki). */
  statusJednostkiZmianaZaplanowana: string;
  /** Fragment informacji „zmiana od [data]” na karcie (bez wielkości liter). */
  fragmentInformacjiZmianyOd: string;
  /** Wzorzec (bez wielkości liter) informacji dla zgłaszającego, że zmiana nastąpi w kolejnym kroku. */
  wzorzecInformacjiKolejnyKrok: string;
}

/** Dane stałe TS_23 – wycofanie zgłoszenia przez zgłaszającego. */
export interface DaneTs23 {
  filtryAktywnejJt: UstawieniaFiltrow;
  dniDoZmiany: number;
  dniDoLikwidacji: number;
  komentarzWycofania: string;
  komentarzZwrotu: string;
  /** Zdarzenia „Historii zgłoszenia” przy wycofaniu z danego statusu. */
  zdarzenieWycofaniaZarejestrowanego: string;
  zdarzenieWycofaniaZwroconego: string;
  /** Wzorzec (bez wielkości liter) informacji o nieodwracalności w oknie wycofania. */
  wzorzecNieodwracalnosci: string;
  statusJednostkiAktywna: string;
}

/** Przypadek TS_24 – mail przy przejściu statusu. */
export interface PrzypadekPowiadomienia {
  /** Identyfikator, np. „TC-170”. */
  id: string;
  nazwa: string;
  /** Klucz `TAGI.priorytet`: „wysoki”, „sredni”, „niski”. */
  priorytet: string;
  /** Klucz `TAGI.rodzaj`: „pozytywny”, „negatywny”. */
  rodzaj: string;
  smoke: boolean;
  regresja: boolean;
  /**
   * Przejście wykonywane w Act (klucz mapy przejść w spec: zlozenie, przejecie, zwrot, ponowneWyslanie, odrzucenie,
   * akceptacja, zakonczenie, wycofanie, anulowanieZwrotu); brak = przypadek wymaga roli niedostępnej na dev.
   */
  przejscie?: string;
  /** Czego oczekujemy w skrzynce (opis do TODO / raportu). */
  oczekiwanyMail: string;
  /** Dodatkowa blokada (np. brak roli „Akceptujący koszty”). */
  blokada?: string;
}

/** Dane stałe TS_24 – powiadomienia mailowe przy zmianie statusu. */
export interface DaneTs24 {
  filtryAktywnejJt: UstawieniaFiltrow;
  dniDoZmiany: number;
  komentarz: string;
  przypadki: PrzypadekPowiadomienia[];
}

/** Dane stałe TS_25 – historia zgłoszenia i ślad audytowy. */
export interface DaneTs25 {
  filtryAktywnejJt: UstawieniaFiltrow;
  dniDoZmiany: number;
  komentarzZwrotu: string;
  /** Zdarzenia pełnego obiegu ze zwrotem – w kolejności chronologicznej. */
  zdarzeniaPelnegoObiegu: string[];
  /** Zdarzenia wykonywane przez administratora (przejęcia, zwrot, akceptacja, zakończenie). */
  zdarzeniaAdministratora: string[];
  /** Zdarzenia wykonywane przez zgłaszającego (złożenie, ponowne wysłanie). */
  zdarzeniaZglaszajacego: string[];
  /** Wzorzec daty z godziną w historii zgłoszenia (np. „2026-11-23 10:32”). */
  wzorzecDatyZGodzina: string;
  tekstEdycji: string;
}

/** Dane stałe TS_28 – zgłoszenie utworzenia jednostki technicznej. */
export interface DaneTs28 {
  /** Stałe pola nowej JT (obszar, pion, adres) – nazwy i nr budynku z buildera. */
  nowaJednostka: DaneNowejJednostki;
  /** Komunikaty walidacji pól obowiązkowych (dev 23.11.2026). */
  komunikaty: {
    nazwaPelna: string;
    obszar: string;
    ulica: string;
    kodPocztowy: string;
    uzasadnienieKosztow: string;
  };
  regionJt: string;
  typJt: string;
  /** Rodzaj zgłoszenia w „Moje zgłoszenia” (kolumna „Rodzaj zgł.”). */
  rodzajWMoichZgloszeniach: string;
  /** Rodzaj zgłoszenia na podglądzie („Rodzaj zgłoszenia”). */
  rodzajWPodgladzie: string;
  /** Opcja „brak” listy „Pion*” i jej prezentacja w ścieżce struktury podglądu. */
  pionBrak: string;
  prezentacjaPionuBrak: string;
  /** Plik z `src/data/pliki`. */
  plikZalacznika: string;
  /** Data utworzenia wsteczna i przyszła – dni od dziś (TC-359, TC-360). */
  dniDataWsteczna: number;
  dniDataPrzyszla: number;
  etykiety: { nazwaKrotka: string; dataUtworzenia: string; rodzajZgloszenia: string };
}

/** Dane stałe TS_29 – zgłoszenie utworzenia KOC z jednostkami wewnętrznymi i bez. */
export interface DaneTs29 {
  nowaJednostka: DaneNowejJednostki;
  typKafelka: string;
  /** Liczba jednostek wewnętrznych w TC-219. */
  liczbaJednostekTc219: number;
  /** Wzorzec komunikatu pola wymaganego ([ZAŁOŻENIE] – treści dla KOC niezweryfikowane). */
  wzorzecKomunikatuWymaganego: string;
  /** Adres KOC i nr lokalu jednostki wewnętrznej (TC-217). */
  tc217: { adres: DaneNowejJednostki; nrLokaluJednostkiWewnetrznej: string };
}

/** Dane stałe TS_30 – zgłoszenie utworzenia SJO. */
export interface DaneTs30 {
  nowaJednostka: DaneNowejJednostki;
  typKafelka: string;
  /** Typ jednostki na podglądzie zgłoszenia. */
  typJednostki: string;
  komunikatBrakuUzasadnienia: string;
  /** Fragmenty pytań jednostki wewnętrznej widoczne na podglądzie (PS, MPK kosztowy, O-ZSI, statystyczna). */
  pytaniaJednostkiWewnetrznej: string[];
}

/** Dane stałe TS_37 – poufność zmian i jednostek z datą przyszłą. */
export interface DaneTs37 {
  filtryAktywnejJt: UstawieniaFiltrow;
  /** Data obowiązywania D = jutro. */
  dniDoZmiany: number;
  /** Pole „Nazwa” w sekcji „Zmiany do wprowadzenia” podglądu. */
  poleNazwyWPodgladzie: string;
  etykietaZmianaObowiazujeOd: string;
  statusJednostkiZmianaZaplanowana: string;
}

/** Dane stałe TS_47 – oddziały w likwidacji. */
export interface DaneTs47 {
  filtryOddzialuWLikwidacji: UstawieniaFiltrow;
  /** Opis kafelka „Oddziały w likwidacji” (dev 23.11.2026: „Najbliższy koniec okresu: …”). */
  opisKafelka: string;
}

/** Dane stałe TS_49 – lista „Moje zgłoszenia” i numeracja zgłoszeń. */
export interface DaneTs49 {
  filtryAktywnejJt: UstawieniaFiltrow;
  dniDoZmiany: number;
  /** Wzorzec numeru zgłoszenia (karta jednostki, historia zmian: „ZG/<rok>/<4 cyfry>”). */
  wzorzecNumeru: string;
}

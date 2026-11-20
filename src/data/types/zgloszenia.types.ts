import type { UstawieniaFiltrow } from '../../components/panel-filtrow.component';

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
  /** Nowy adres siedziby – zmieniane ulica, nr budynku i kod; przedrostek i miasto to wartości obecne JT na dev. */
  tc72: { przedrostek: string; miasto: string; ulica: string; nrBudynku: string; kodPocztowy: string };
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
  /** Fragment komunikatu o dozwolonych formatach ([ZAŁOŻENIE] – treść nieustalona, P-18). */
  tc87: { plik: string; fragmentKomunikatuFormatu: string };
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
  adresBrakuUprawnien: string;
  komunikatBrakuUprawnien: string;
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
  typJednostkiJt: string;
}

/** Dane stałe TS_15 – zmiana przeznaczenia MPK jednostki technicznej (akceptacja kosztów). */
export type DaneTs15 = DaneZgloszen;

/** Dane stałe TS_16 – zgłoszenie likwidacji. */
export interface DaneTs16 extends DaneZgloszen {
  /** Liczba dni w przyszłość dla daty likwidacji (TC-107, TC-114). */
  dniDoLikwidacji: number;
}

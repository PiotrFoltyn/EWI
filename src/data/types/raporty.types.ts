import type { UstawieniaFiltrow } from '../../components/panel-filtrow.component';

/** Wzorzec pliku od odbiorcy: wiersz nagłówków (od 1, jak w Excelu) i kolumny w kolejności. */
export interface WzorzecPliku {
  plik: string;
  arkusz?: string;
  wierszNaglowkow: number;
  kolumny: string[];
}

/** Dane stałe scenariusza TS_10 – pliki MPK_DICT, Temat 5013 i Zmiany OZSI (wzorce dostarczone 18.11.2026). */
export interface DaneTs10 {
  wzorzecMpkDict: WzorzecPliku;
  wzorzecTemat5013: WzorzecPliku;
  /** Nazwy kolumn używane w asercjach. */
  kolumny: {
    kodMpk: string;
    kodSp: string;
    dataLikwidacji: string;
    ps: string;
    nazwa: string;
    ozsi: string;
  };
  /** Wartość „Kod jednostki MPK” dla jednostek zlikwidowanych w MPK_DICT (P-66). */
  znacznikLikwidacji: string;
  /** Format numeru PS (4 cyfry z wiodącymi zerami, P-67). */
  formatPs: string;
  nazwaPlikuMpkDict: string;
  nazwaPlikuTemat5013: string;
  /**
   * TC-49: `probkiMpk` – jednostki dev porównywane z kartą; `zlikwidowaneBezDatyWeWzorcu` – wiersze „_likw” bez „data likwidacji” we wzorcu od odbiorcy (dane źródłowe). */
  tc49: { probkiMpk: string[]; zlikwidowaneBezDatyWeWzorcu: number };
}

/** Dane stałe scenariusza TS_11 – raport ad hoc (raport własny); daty „do” = dziś z buildera. */
export interface DaneTs11 {
  /** Raport ad hoc: tytuł w wierszu 1, nagłówki w wierszu 2. */
  wierszNaglowkow: number;
  wierszNaglowkowTemat5013: number;
  kolumny: { nazwa: string; ps: string; mpk: string; ozsi: string; dataObowiazywania: string };
  /** Początek okresu obejmującego zmiany jednostek na dev (import 13.11.2026). */
  okresZmian: { od: string };
  tc57: { nazwa: string };
  tc58: { ps: string };
  tc59: { mpk: string };
  tc60: { ozsi: string };
  tc61: { od: string };
  tc62: { nazwa: string; od: string };
  /** Okres bez zmian i komunikat w wierszu „Ostatni raport ad hoc nie powstał (…): <komunikat>”. */
  tc63: { od: string; do: string; komunikatBrakuZmian: string };
}

/** Dane stałe TS_39 – statystyki procesu (dashboard administratora i statystyki zdarzeń). */
export interface DaneTs39 {
  filtryAktywnejJt: UstawieniaFiltrow;
  dniDoZmiany: number;
  /** Opcje listy „Typ jednostki” statystyk i tekst wiersza tabeli. */
  typStatystykJt: string;
  typStatystykSjo: string;
  wierszSumy: string;
  /** Dni od dziś dla filtra daty kolejki (wczoraj = -1). */
  dniFiltraKolejki: number;
}

/** Dane stałe TS_40 – raporty standardowe. */
export interface DaneTs40 {
  /** Wiersz nagłówków i nazwy kolumn plików (jak TS_10). */
  wierszNaglowkowTemat5013: number;
  wierszNaglowkowMpkDict: number;
  kolumny: { kodMpk: string; nip: string; pid: string };
  /** Filtry Rejestru dla oddziału w likwidacji (jak TS_08 / TC-38). */
  filtryOddzialuWLikwidacji: UstawieniaFiltrow;
  nipNeutralny: string;
  pidNeutralny: string;
  /** Daty raportu ad hoc z odwróconym zakresem (TC-289). */
  tc289: { dataOd: string; dataDo: string };
}

/** Dane stałe TS_41 – generowanie i planowanie plików dla odbiorców. */
export interface DaneTs41 {
  /** Godzina planu (TC-291). */
  godzinaPlanu: string;
  /** Dni od dziś: plan jutro, plan w przeszłości. */
  dniPlanu: number;
  dniPlanuWPrzeszlosci: number;
  /** Wzorce (bez wielkości liter) komunikatów walidacji planu – treści nieustalone (P-04, P-48). */
  wzorceKomunikatow: { godzinaWymagana: string; dataWPrzeszlosci: string };
}

/** Dane stałe TS_42 – import jednostek (walidacje plików). */
export interface DaneTs42 {
  /** Nagłówki plików testowych (fragment układu wzorców TS_10) i wiersze nagłówków. */
  temat5013: { naglowki: string[]; wierszNaglowkow: number };
  mpkDict: { naglowki: string[]; wierszNaglowkow: number };
  /** Limit rozmiaru pliku i rozmiar ponad limit (MB). */
  limitMb: number;
  rozmiarPonadLimitMb: number;
  wzorceKomunikatow: { obaPliki: string; tylkoXlsx: string; rozmiar: string };
  /** Filtry Rejestru dla jednostek historycznych regionów (TC-307) i oczekiwane litery MPK. */
  regionyHistoryczne: { region: string; litera: string }[];
}

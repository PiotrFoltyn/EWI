import type { UstawieniaFiltrow } from '../../components/panel-filtrow.component';
import type { DaneNowejJednostki } from '../../pages/zgloszenie.page';

/** Dane stałe TS_51 – zgodność formularzy zgłoszeń z plikiem pól. */
export interface DaneTs51 {
  filtryAktywnejJt: UstawieniaFiltrow;
  nowaJednostka: DaneNowejJednostki;
  /**
   * Nazwy dostępności pól formularza utworzenia JT (dev 25.11.2026): wymagane (z „*” – generowaną przez CSS, poza
   * tekstem etykiety) i bez oznaczenia wymagalności. „Data utworzenia” pominięta – zablokowana (defekt P-39, TC-359).
   */
  polaDodaniaJtWymagane: string[];
  polaDodaniaJtNiewymagane: string[];
  regionJt: string;
  typJt: string;
  /** Typy jednostek na kafelkach / w polu „Typ jednostki” formularzy KOC, SJO, Pion. */
  typKoc: { kafelek: string; typ: string };
  typSjo: { kafelek: string; typ: string };
  typPion: { kafelek: string; typ: string };
  /** Pytania jednostki wewnętrznej (fragmenty etykiet). */
  pytaniaJednostkiWewnetrznej: string[];
  /** Etykiety pól do zaznaczenia w „Wybierz co zmieniasz” (plik pól – kolumna „Zmiana danych jednostki”). */
  polaZmiany: string[];
  /** Pole z pliku pól nieobecne na dev 23.11.2026 (sprawdzane miękko). */
  poleZmianyDataUtworzenia: string;
  przedrostkiZPlikuPol: string[];
  plikZalacznika: string;
  komunikatBrakuUzasadnienia: string;
  nazwaDluga41Znakow: string;
  limitNazwyDlugiej: number;
}

/** Dane stałe TS_52 – pola podstawiane i wyliczane na ekranie parametryzacji. */
export interface DaneTs52 {
  /** Adres nowej JT (TC-372: „ul. Puławska <nr z buildera>/3” – nr budynku z buildera, unikalny w przebiegu). */
  nowaJednostka: DaneNowejJednostki;
  /** TC-371: numer rozliczeniowy; „Nr PS” to podpowiedź pierwszego wolnego PS (dev 25.11.2026), Wartość = PS + numer. */
  tc371: { numerRozliczeniowy: string };
  numeryRozliczenioweJt: string[];
  opcjeRodzajuMpk: string[];
  jo2Statystyczny: string;
  wazneDo: string;
  /** Wartości stałe parametryzacji Pionu (plik pól – „Formatka Pion”). */
  tc374: {
    typKafelka: string;
    psNadrzednej: string;
    ozsiNadrzednej: string;
    kodRegionu: string;
    regionOzsi: string;
    numerRegionu: string;
    rodzajMpk: string;
    numerRozliczeniowy: string;
  };
}

/** Dane stałe TS_53 – jakość danych po imporcie rzeczywistych plików (import 13.11.2026, tylko odczyt). */
export interface DaneTs53 {
  plikTemat5013: string;
  plikMpkDict: string;
  tc381: { mpk: string; status: string; dataLikwidacji: string };
  /** Minimalna liczba wierszy z problemem danych („_likw” bez daty + data bez znacznika). */
  tc382: { minimalnieZProblemem: number };
  tc383: { mpk: string; brakWartosci: string; nipNeutralny: string };
  tc385: { mpk: string[] };
  tc386: { mpkDlugiejNazwy: string; limitNazwyDlugiej: number; mpkZCudzyslowem: string };
  tc387: { mpk: string; ozsi: string };
  /** Typ w filtrze Rejestru i liczba aktywnych wierszy z odpowiadającym TYP w Temat 5013. */
  tc390: { typJednostki: string; liczba: number }[];
  tc391: { mpk: string; wartosc: string };
  wierszNaglowkowMpkDict: number;
  kolumny: { kodMpk: string; kodSp: string; wartosc: string; dataLikwidacji: string };
  statusAktywna: string;
}

/** Dane stałe TS_54 – odtworzenie plików z danych EWI. */
export interface DaneTs54 {
  filtryZlikwidowanejJt: UstawieniaFiltrow;
  wierszNaglowkowMpkDict: number;
  wierszNaglowkowTemat5013: number;
  kolumny: { kodMpk: string; kodSp: string; dataLikwidacji: string };
  znacznikLikwidacji: string;
}

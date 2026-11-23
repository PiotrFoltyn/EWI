import type { UstawieniaFiltrow } from '../../components/panel-filtrow.component';
import type { DaneNowejJednostki } from '../../pages/zgloszenie.page';

/** Dane stałe TS_51 – zgodność formularzy zgłoszeń z plikiem pól. */
export interface DaneTs51 {
  filtryAktywnejJt: UstawieniaFiltrow;
  nowaJednostka: DaneNowejJednostki;
  /** Etykiety pól formularza utworzenia JT (dev 23.11.2026): wymagane (z „*”) i bez oznaczenia wymagalności. */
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
  /** Adres nowej JT (TC-372: „ul. Puławska 15/3”). */
  nowaJednostka: DaneNowejJednostki;
  ulicaNumer: string;
  /** TC-371: Nr PS i numer rozliczeniowy oraz oczekiwana „Wartość”. */
  tc371: { ps: string; numerRozliczeniowy: string; wartosc: string };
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

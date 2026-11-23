import type { UstawieniaFiltrow } from '../../components/panel-filtrow.component';
import type { DaneNowejJednostki } from '../../pages/zgloszenie.page';

/** Dane stałe TS_31 – zgłoszenie utworzenia Pionu. */
export interface DaneTs31 {
  nowaJednostka: DaneNowejJednostki;
  typKafelkaPion: string;
  /** Typ, którego nie zgłasza się z formularza (BR-ZGL-09). */
  typKafelkaObszar: string;
  komunikatBrakuObszaru: string;
}

/** Dane stałe TS_32 – akceptacja kosztów przy utworzeniu JT. */
export interface DaneTs32 {
  nowaJednostka: DaneNowejJednostki;
  /** Filtry Rejestru dla aktywnej JT kosztowej (rodzaj MPK „W”). */
  filtryJtKosztowej: UstawieniaFiltrow;
  dniDoLikwidacji: number;
  komentarzOdrzucenia: string;
  tytulZgloszenOtwartych: string;
  /** Zdarzenie historii, którego nie ma przy likwidacji JT kosztowej. */
  statusAkceptacjiKosztow: string;
  /** Typy jednostek niewidoczne na liście akceptującego (TC-232). */
  typyNiewidoczneDlaAkceptujacego: string[];
}

/** Dane stałe TS_33 – parametryzacja i zakończenie utworzenia KOC i SJO. */
export interface DaneTs33 {
  nowaJednostka: DaneNowejJednostki;
  typKoc: string;
  typSjo: string;
  literaY: string;
  literaZ: string;
  jo2Glowny: string;
  jo2Statystyczny: string;
  jo3: string;
  /** Kody rodzaju MPK w tabeli komórek MPK karty jednostki. */
  rodzajGlownego: string;
  rodzajStatystycznego: string;
  /** Sufiks nazwy jednostki statystycznej. */
  sufiksStatystycznej: string;
  regionOzsiKocY: string;
  numerRegionuKocY: string;
  numeryRozliczenioweKoc: string[];
  numerRozliczeniowySjo: string;
  wazneDo: string;
  nip: string;
  pid: string;
  statusAktywna: string;
  rodzajHistoriiUtworzenie: string;
}

/** Dane stałe TS_34 – parametryzacja i zakończenie utworzenia Pionu i JT. */
export interface DaneTs34 {
  nowaJednostka: DaneNowejJednostki;
  typPion: string;
  literaY: string;
  jo2Pionu: string;
  jo2Statystyczny: string;
  jo3: string;
  psNadrzednejPionu: string;
  numerRozliczeniowyPionu: string;
  /** Opcje listy „Rodzaj MPK” na ekranie parametryzacji i kody w tabeli karty. */
  opcjaRodzajuW: string;
  opcjaRodzajuH: string;
  kodRodzajuW: string;
  kodRodzajuH: string;
  /** Numer rozliczeniowy wybierany dla JT niekosztowej (z zapisem w O-ZSI). */
  numerRozliczeniowyJt: string;
  etykietaNumeruRozliczeniowego: string;
  statusAktywna: string;
  rodzajHistoriiUtworzenie: string;
}

/** Dane stałe TS_35 – parametryzacja jednostek wewnętrznych KOC i SJO. */
export interface DaneTs35 {
  nowaJednostka: DaneNowejJednostki;
  typKoc: string;
  literaZ: string;
  /** Wartości listy JO2 jednostki wewnętrznej. */
  jo2JednostkiWewnetrznej: string[];
  jo2Statystyczny: string;
  rodzajStatystycznej: string;
}

/** Dane stałe TS_36 – unikalność i format identyfikatorów MPK, PS i O-ZSI. */
export interface DaneTs36 {
  nowaJednostka: DaneNowejJednostki;
  /** Istniejąca aktywna JT (tylko odczyt): JO1 MPK (bez litery), O-ZSI i PS – do prób duplikatu. */
  istniejaca: { jo1: string; ozsi: string; ps: string };
  /** Filtry Rejestru dla zlikwidowanej JT (MPK do ponownego użycia). */
  filtryZlikwidowanejJt: UstawieniaFiltrow;
  /** Filtry Rejestru dla aktywnej JT z historyczną literą regionu B. */
  filtryJtRegionuB: UstawieniaFiltrow;
  literaRegionuB: string;
  dniDoZmiany: number;
  psNiedozwolony: string;
  /** JO1 krótszy niż 3 znaki do wpisania (MPK < 8 znaków). */
  jo1Niepelny: string;
  /** Pierwsza litera O-ZSI różna od litery MPK („Y”). */
  literaOzsiNiezgodna: string;
  /** Wzorce (bez wielkości liter) treści komunikatów walidacji – treści nieustalone (P-04). */
  wzorceKomunikatow: {
    mpkUzywany: string;
    mpkZlikwidowanej: string;
    ozsiUzywany: string;
    psUzywany: string;
    formatPs: string;
    dlugoscMpk: string;
    pierwszyZnakOzsi: string;
  };
}

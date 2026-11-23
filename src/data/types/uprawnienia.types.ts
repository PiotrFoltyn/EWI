import type { UstawieniaFiltrow } from '../../components/panel-filtrow.component';
import type { DaneNowejJednostki } from '../../pages/zgloszenie.page';

/** Dane stałe TS_26 – logowanie i menu zależne od roli. */
export interface DaneTs26 {
  /** Pełny układ menu roli (kolejność jak w aplikacji; „Dashboard” = „Lista zadań”). */
  pozycjeMenuUzytkownika: string[];
  pozycjeMenuAdministratora: string[];
  /** Zakładki panelu „Zarządzanie” – „Słowniki” i „Import jednostek” z przypadku są tu, nie w menu głównym. */
  zakladkiZarzadzania: string[];
  /** Nazwa roli w nagłówku (fragment – dev pokazuje np. „Administrator (BRS)”). */
  rolaUzytkownika: string;
  rolaAdministratora: string;
}

/** Dane stałe TS_27 – macierz uprawnień: kafelki zgłoszeń i funkcje obsługi wg roli. */
export interface DaneTs27 {
  filtryAktywnejJt: UstawieniaFiltrow;
  dniDoZmiany: number;
  /** Typy kafelków zgłoszeń roli „Zgłaszający KOC/SJO/Pion” (bez JT). */
  typyKocSjoPion: string[];
  typOddzial: string;
  /** Dashboard akceptującego koszty. */
  tytulZgloszenOtwartych: string;
  kolumnyZgloszenOtwartych: string[];
  /** Akcje akceptującego koszty, niedostępne dla innych ról. */
  akcjeAkceptacjiKosztow: string[];
  /** Adres formularza utworzenia oddziału ([ZAŁOŻENIE] – parametry jak w adresie formularza z karty). */
  adresFormularzaOddzialu: string;
  /** Stałe dane nowej JT (TC-201) – nazwy z buildera. */
  nowaJednostka: DaneNowejJednostki;
}

/** Dane stałe TS_12 – weryfikacja zasilenia katalogu (Zarządzanie → Import jednostek). */
export interface DaneTs12 {
  /** Nazwy plików źródłowych importu (wzorce od odbiorców z 18.11.2026). */
  plikTemat5013: string;
  plikMpkDict: string;
  /** Wartość kolumny „Status” zakończonego importu. */
  statusZakonczonegoImportu: string;
  /**
   * TC-65: oczekiwana liczba jednostek w raporcie migracji wzorcowych plików – wartość z raportu EWI (dev 20.11 i
   * 24.11.2026). Arkusz scenariuszy zakłada 42 125 (17 350 + 30 + 38 + 24 707) – rozbieżność do wyjaśnienia z analitykiem.
   */
  tc65: { liczbaJednostek: number };
  /** TC-66: lista kontrolna identyfikatorów (aktywne jednostki z obu plików). */
  tc66: {
    listaKontrolnaMpk: string[];
    listaKontrolnaOzsi: string[];
  };
  /** TC-69: jednostka nadrzędna i jej podrzędne wg pliku źródłowego. */
  tc69: {
    mpkNadrzednej: string;
    mpkPodrzednychZPliku: string[];
  };
  /** Ekran OutSystems, na który aplikacja przekierowuje rolę bez uprawnień (TC-70). */
  adresBrakuUprawnien: string;
  komunikatBrakuUprawnien: string;
}

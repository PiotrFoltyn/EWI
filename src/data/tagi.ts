/**
 * Słownik dozwolonych tagów testów.
 * Priorytet mapowany z zakładki „Kwalifikacja”: Wysoki → @P1, Średni → @P2, Niski → @P3.
 */
export const TAGI = {
  priorytet: { wysoki: '@P1', sredni: '@P2', niski: '@P3' },
  rodzaj: { pozytywny: '@pozytywny', negatywny: '@negatywny' },
  warstwa: { e2e: '@e2e', api: '@api' },
  kwalifikacja: { smoke: '@smoke', regresja: '@regresja' },
  /**
   * Bezpieczeństwo (projekt `bezpieczenstwo`, folder `tests/bezpieczenstwo`): `@bezpieczenstwo` na całym obszarze,
   * `@pasywny` – kontrola bez tworzenia danych (można uruchamiać zawsze), `@aktywny` – kontrola modyfikująca stan dev
   * (uruchamiana świadomie, po zgodzie; skill `analiza-bezpieczenstwa`).
   */
  bezpieczenstwo: { obszar: '@bezpieczenstwo', pasywny: '@pasywny', aktywny: '@aktywny' },
} as const;

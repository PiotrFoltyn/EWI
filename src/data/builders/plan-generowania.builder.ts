/** Termin zaplanowanego generowania pliku – okno „Generowanie pliku” przyjmuje datę i pełną godzinę („GG:00”). */
export interface TerminPlanu {
  /** Dzień generowania (godzina ustawiona na 12:00 – do kalendarza i formatowania daty). */
  data: Date;
  /** Godzina z listy „Godzina*”, np. „14:00”. */
  godzina: string;
}

/**
 * Termin generowania co najmniej `godziny` godzin od teraz, zaokrąglony w górę do pełnej godziny (lista „Godzina*” ma
 * tylko pełne godziny). Po przekroczeniu północy data przechodzi na następny dzień. Liczony z czasu lokalnego
 * (Europe/Warsaw – jak aplikacja).
 * @param godziny - minimalne przesunięcie od teraz, np. 3
 * @returns data i godzina planu
 */
export function terminZaGodzin(godziny: number): TerminPlanu {
  const termin = new Date();
  termin.setHours(termin.getHours() + godziny);
  if (termin.getMinutes() > 0 || termin.getSeconds() > 0 || termin.getMilliseconds() > 0) {
    termin.setHours(termin.getHours() + 1, 0, 0, 0);
  }
  const godzina = `${String(termin.getHours()).padStart(2, '0')}:00`;
  termin.setHours(12, 0, 0, 0);
  return { data: termin, godzina };
}

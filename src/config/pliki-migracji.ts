import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** Domyślny folder wzorcowych plików migracji (Temat 5013, MPK_DICT) – poza repozytorium, jak arkusz scenariuszy. */
const DOMYSLNY_KATALOG = 'C:/Users/PiotrFoltyn/OneDrive - sourceful.nl/Documents/PKO/EWI/Documentation';

/**
 * Pełna ścieżka wzorcowego pliku migracji z folderu `EWI_PLIKI_MIGRACJI_KATALOG` (domyślnie folder Documentation).
 * Pliki od odbiorców nie trafiają do repozytorium (rozmiar, dane banku).
 * @param nazwaPliku - nazwa pliku, np. „MPK_DICT_2026-10-28.xlsx”
 * @returns ścieżka istniejącego pliku
 */
export function sciezkaPlikuMigracji(nazwaPliku: string): string {
  const sciezka = join(process.env.EWI_PLIKI_MIGRACJI_KATALOG || DOMYSLNY_KATALOG, nazwaPliku);
  if (!existsSync(sciezka)) {
    throw new Error(`Brak pliku migracji ${sciezka}. Ustaw EWI_PLIKI_MIGRACJI_KATALOG w .env (wzór: .env.example).`);
  }
  return sciezka;
}

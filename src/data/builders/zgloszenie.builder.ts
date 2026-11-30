import type { DaneNowejJednostki } from '../../pages/zgloszenie.page';

/** Unikalne wartości jednego zgłoszenia – parametryzowane datą i godziną, bo w EWI nie może być duplikatów. */
export interface DaneZgloszenia {
  /** Znacznik „RRMMDD-GGMMSS” (Europe/Warsaw) z losowym przyrostkiem – wspólny dla wszystkich pól zgłoszenia. */
  znacznik: string;
  /** Nazwa pełna nowej jednostki (zgłoszenie utworzenia) – identyfikuje zgłoszenie w kolejkach. */
  nazwaPelna: string;
  /** Nowa nazwa długa (max 40 znaków). */
  nazwaDluga: string;
  /** Nazwa krótka o długości dokładnie 20 znaków (wartość brzegowa BR-PAR-04). */
  nazwaKrotkaMaksymalna: string;
  /** Nowa nazwa krótka (max 20 znaków). */
  nazwaKrotka: string;
  /** Uzasadnienie zgłoszenia z identyfikatorem przypadku i znacznikiem – pozwala odnaleźć zgłoszenie. */
  uzasadnienie: string;
  /** Uzasadnienie kosztów (zmiana przeznaczenia MPK). */
  uzasadnienieKosztow: string;
  /** Nowy nr budynku siedziby – minuty i sekundy znacznika bez zer wiodących (np. „1005”), różny od obecnego. */
  nrBudynku: string;
}

/**
 * Znacznik czasu w strefie Europe/Warsaw w formacie „RRMMDD-GGMMSS” z dwuznakowym losowym przyrostkiem
 * (dwa testy uruchomione w tej samej sekundzie na różnych workerach dostaną różne wartości).
 * @returns znacznik, np. „261118-131005K7”
 */
export function znacznikCzasu(): string {
  const czesci = new Intl.DateTimeFormat('pl-PL', {
    timeZone: 'Europe/Warsaw',
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const czesc = (typ: Intl.DateTimeFormatPartTypes): string => czesci.find((c) => c.type === typ)?.value ?? '00';
  const losowy = Math.floor(Math.random() * 36 ** 2)
    .toString(36)
    .toUpperCase()
    .padStart(2, '0');
  return `${czesc('year')}${czesc('month')}${czesc('day')}-${czesc('hour')}${czesc('minute')}${czesc('second')}${losowy}`;
}

/**
 * Buduje unikalne dane zgłoszenia dla przypadku testowego.
 * @param idPrzypadku - identyfikator przypadku, np. „TC-107”
 * @returns nazwy i uzasadnienia z tym samym znacznikiem
 */
export function zbudujDaneZgloszenia(idPrzypadku: string): DaneZgloszenia {
  const znacznik = znacznikCzasu();
  return {
    znacznik,
    nazwaPelna: `TEST AUTO ${idPrzypadku} ${znacznik}`,
    nazwaDluga: `TEST AUTO ${idPrzypadku} ${znacznik}`.slice(0, 40),
    // Znacznik ma 15 znaków („RRMMDD-GGMMSS” + 2 losowe) – „TA20 ” + znacznik = 20.
    nazwaKrotkaMaksymalna: `TA20 ${znacznik}`.slice(0, 20).padEnd(20, 'X'),
    nazwaKrotka: `TA ${znacznik}`.slice(0, 20),
    uzasadnienie: `Test automatyczny ${idPrzypadku} – ${znacznik}`,
    uzasadnienieKosztow: `Test automatyczny ${idPrzypadku} – koszty ${znacznik}`,
    // Znacznik „RRMMDD-GGMMSS…” – znaki 9–12 to MMSS; zero dałoby nieprawidłowy numer.
    nrBudynku: String(Number(znacznik.slice(9, 13)) || 1),
  };
}

/** Kompletne dane zgłoszenia utworzenia jednostki – pola formularza i uzasadnienia. */
export interface DaneZgloszeniaUtworzenia {
  /** Pola formularza: stałe (obszar, pion, adres) + unikalne nazwy i nr budynku. */
  jednostka: DaneNowejJednostki & { nazwaPelna: string; nazwaKrotka: string; nrBudynku: string };
  uzasadnienie: string;
  uzasadnienieKosztow: string;
}

/**
 * Buduje dane zgłoszenia utworzenia jednostki: stałe pola z .json uzupełnia unikalnymi nazwami i nr budynku.
 * @param idPrzypadku - identyfikator przypadku, np. „TC-202”
 * @param stale - stałe pola nowej jednostki (obszar, pion, adres)
 * @returns dane formularza i uzasadnienia z tym samym znacznikiem
 */
export function zbudujDaneUtworzenia(idPrzypadku: string, stale: DaneNowejJednostki): DaneZgloszeniaUtworzenia {
  const zgloszenie = zbudujDaneZgloszenia(idPrzypadku);
  return {
    jednostka: {
      ...stale,
      nazwaPelna: zgloszenie.nazwaPelna,
      nazwaDluga: zgloszenie.nazwaDluga,
      nazwaKrotka: zgloszenie.nazwaKrotka,
      nrBudynku: zgloszenie.nrBudynku,
    },
    uzasadnienie: zgloszenie.uzasadnienie,
    uzasadnienieKosztow: zgloszenie.uzasadnienieKosztow,
  };
}

/**
 * Data przesunięta o podaną liczbę dni od dziś (Europe/Warsaw – czas lokalny maszyny testowej).
 * @param dni - liczba dni (ujemna = przeszłość)
 * @returns data w południe (bez przesunięć strefy przy wyborze w kalendarzu)
 */
export function dataZaDni(dni: number): Date {
  const data = new Date();
  data.setHours(12, 0, 0, 0);
  data.setDate(data.getDate() + dni);
  return data;
}

/** Numery „nadane w SAP” do parametryzacji utworzenia – testowe, z prefiksem „T”, żeby nie trafić w dane z migracji. */
export interface NumeryTestowe {
  /** 3 znaki JO1 (np. „T4K” → MPK „YT4K0000”). */
  jo1: string;
  /** O-ZSI jednostki głównej (4 znaki). */
  ozsi: string;
  /** O-ZSI rekordu statystycznego (4 znaki, inny niż główny). */
  ozsiStatystycznej: string;
  /** Numer PS jednostki (4 cyfry, „9” + 3 losowe). */
  ps: string;
}

/**
 * Losowy ciąg znaków [0-9A-Z] o podanej długości.
 * @param dlugosc - liczba znaków
 * @returns ciąg znaków
 */
function losoweZnaki(dlugosc: number): string {
  return Array.from({ length: dlugosc }, () => Math.floor(Math.random() * 36).toString(36))
    .join('')
    .toUpperCase();
}

/**
 * Buduje testowe numery parametryzacji. Unikalność nie jest gwarantowana (1296 kombinacji JO1 z prefiksem „T”) –
 * kolizję zgłosi walidacja unikalności EWI (TS_36).
 * @returns JO1 i identyfikatory O-ZSI
 */
export function zbudujNumeryTestowe(): NumeryTestowe {
  const ozsi = `T${losoweZnaki(3)}`;
  let ozsiStatystycznej = `T${losoweZnaki(3)}`;
  while (ozsiStatystycznej === ozsi) {
    ozsiStatystycznej = `T${losoweZnaki(3)}`;
  }
  const ps = `9${String(Math.floor(Math.random() * 1000)).padStart(3, '0')}`;
  return { jo1: `T${losoweZnaki(2)}`, ozsi, ozsiStatystycznej, ps };
}

/** Testowe numery PS w trzech dopuszczalnych formatach (BR-NUM-06). */
export interface NumeryPsTestowe {
  /** 4 cyfry z wiodącym zerem, np. „0420”. */
  czteroCyfrowy: string;
  /** 6 cyfr, np. „104205”. */
  szescioCyfrowy: string;
  /** 4 znaki alfanumeryczne (litera, cyfra, litera, cyfra), np. „A1B2”. */
  alfanumeryczny: string;
}

/**
 * Buduje losowe numery PS w trzech formatach. Wolność numeru nie jest gwarantowana – kolizję zgłosi walidacja EWI.
 * @returns numery PS
 */
export function zbudujNumeryPs(): NumeryPsTestowe {
  const cyfry = (n: number): string => String(Math.floor(Math.random() * 10 ** n)).padStart(n, '0');
  const litera = (): string => String.fromCharCode(65 + Math.floor(Math.random() * 26));
  return {
    czteroCyfrowy: `0${cyfry(3)}`,
    szescioCyfrowy: `10${cyfry(4)}`,
    alfanumeryczny: `${litera()}${cyfry(1)}${litera()}${cyfry(1)}`,
  };
}

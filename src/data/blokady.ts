/**
 * Powody `test.fixme` wspólne dla wielu scenariuszy – brak kont ról na dev (23.11.2026).
 * Testy używają ich warunkowo: `test.fixme(!znajdzKonto(rola), BLOKADA)` – włączą się same po uzupełnieniu .env.
 */
export const BRAK_KONTA_KOC =
  'Brak konta „Zgłaszający KOC/SJO/Pion” na dev – uzupełnij EWI_ZGLASZAJACY_KOC_SJO_PION_* w .env.';

/**
 * P-38 + zasada „domyślnie konto Administratora”: Administrator składa też zgłoszenia utworzenia KOC / SJO / Pionu.
 * Dev 25.11.2026: jedyny kafelek Administratora to „Nowe zgłoszenie – jednostka techniczna +”, a „Typ jednostki” w
 * formularzu utworzenia jest zablokowany na „Jednostka techniczna”. Potwierdzone ponownie na dev 01.12.2026 (walidacja
 * TS_30, TS_31): dashboard bez kafelków KOC/SJO/Pion i bez „+ Nowe zgłoszenie”, lista „Typ jednostki” (zablokowana) ma
 * jedyną opcję „Jednostka techniczna”.
 */
export const DEFEKT_ADMINISTRATOR_UTWORZENIE_KOC_SJO_PION =
  'Defekt (P-38): Administrator nie może zgłosić utworzenia KOC/SJO/Pion – tylko kafelek „Nowe zgłoszenie – jednostka techniczna +”, „Typ jednostki” zablokowany na JT (dev 25.11.2026, potwierdzone 01.12.2026). Po poprawce usuń fixme.';

/**
 * P-38 + zasada „domyślnie konto Administratora”: decyzję kosztową podejmuje Administrator. Dev 25.11.2026
 * (zgłoszenie 166): na zgłoszeniu w „Akceptacji kosztów” Administrator ma tylko „Przejmij”, a po przejęciu – żadnej
 * akcji („Akceptacja kosztów: Oczekuje na decyzję”). Potwierdzone 01.12.2026 (zgłoszenie 452, TS_15 / TC-102).
 * Decyzja 01.12.2026: przypadki bez `fixme` – celowo czerwone z adnotacją `defekt` do czasu poprawki.
 */
export const DEFEKT_ADMINISTRATOR_AKCEPTACJA_KOSZTOW = {
  type: 'defekt',
  description:
    'Defekt (P-38): Administrator nie podejmie decyzji kosztowej – na zgłoszeniu w „Akceptacji kosztów” ma tylko „Przejmij”, po przejęciu brak „Pobierz do obsługi” / „Akceptuj koszty” / „Odrzuć” („Akceptacja kosztów: Oczekuje na decyzję”; dev 25.11.2026 – zgłoszenie 166, potwierdzone 01.12.2026 – zgłoszenie 452). Test celowo czerwony do czasu poprawki; każdy przebieg zostawia na dev zgłoszenie w „Akceptacji kosztów” (blokuje JT).',
};

export const BRAK_KONTA_AKCEPTUJACEGO =
  'Brak konta „Akceptujący koszty” na dev – uzupełnij EWI_AKCEPTUJACY_KOSZTY_* w .env.';

/** Dobór JT kosztowej (TS_15 / TC-101, TS_32 / TC-231) – Rejestr nie filtruje po ewidencji kosztów. */
export const BRAK_FILTRA_JT_KOSZTOWEJ =
  'Blokada danych: filtr „Rodzaj MPK” nie ma kodu „W” (dev 25.11.2026) – brak sposobu doboru JT kosztowej.';

export const DEFEKT_ZAPISU_PARAMETRYZACJI =
  'Dev 23.11.2026 (zgłoszenie JT 117): „Zapisz parametryzacje” odrzuca wypełniony formularz – „This field is required.” przy polach zablokowanych i pustych (Region O-ZSI, O-ZSI jednostki nadrzędnej, PS jednostki wspierającej). Do zgłoszenia jako defekt; po poprawce usuń fixme.';

export const JEDNO_KONTO_UZYTKOWNIKA =
  'Przypadek wymaga drugiego konta „Użytkownik podstawowy” (inne niż zgłaszający) – .env obsługuje jedno konto roli.';

export const JEDNO_KONTO_AKCEPTUJACEGO =
  'Przypadek wymaga dwóch kont „Akceptujący koszty” – .env obsługuje jedno konto roli (P-23).';

export const BRAK_INTEGRACJI_SAP =
  'Opcjonalny (18.11): integracja i synchronizacja z SAP wstrzymane (P-30, P-50) – brak SAP testowego dla EWI.';

export const ZAKAZ_WYSYLKI_ZEWNETRZNEJ =
  'Testy nie wysyłają niczego do systemów zewnętrznych (CLAUDE.md) – wysyłka na skrzynkę Alnovy weryfikowana manualnie na skrzynce testowej.';

/**
 * Przypadki, które dotąd blokował defekt i mają tylko zaślepkę (bez kroków). Ustalenie 01.12.2026: w aplikacji nie ma
 * już defektów – `fixme` zostaje wyłącznie dlatego, że kroków nie zautomatyzowano (bez nich test byłby fałszywie zielony).
 */
export const DO_AUTOMATYZACJI =
  'Do zautomatyzowania: defekt blokujący przypadek uznany za poprawiony (01.12.2026), kroki przypadku jeszcze nie zaimplementowane.';

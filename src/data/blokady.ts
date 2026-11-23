/**
 * Powody `test.fixme` wspólne dla wielu scenariuszy – brak kont ról na dev (23.11.2026).
 * Testy używają ich warunkowo: `test.fixme(!znajdzKonto(rola), BLOKADA)` – włączą się same po uzupełnieniu .env.
 */
export const BRAK_KONTA_KOC =
  'Brak konta „Zgłaszający KOC/SJO/Pion” na dev – uzupełnij EWI_ZGLASZAJACY_KOC_SJO_PION_* w .env.';

export const BRAK_KONTA_AKCEPTUJACEGO =
  'Brak konta „Akceptujący koszty” na dev – uzupełnij EWI_AKCEPTUJACY_KOSZTY_* w .env.';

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

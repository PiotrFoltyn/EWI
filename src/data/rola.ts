/** Role aplikacji EWI (nadawane z grup AD). Wartość = nazwa pliku stanu sesji. */
export enum Rola {
  Administrator = 'administrator',
  UzytkownikPodstawowy = 'uzytkownik-podstawowy',
  /** Brak konta na dev (23.11.2026) – testy roli są `fixme`, dopóki w .env nie ma loginu i hasła. */
  ZglaszajacyKocSjoPion = 'zglaszajacy-koc-sjo-pion',
  /** Brak konta na dev (23.11.2026) – testy roli są `fixme`, dopóki w .env nie ma loginu i hasła. */
  AkceptujacyKoszty = 'akceptujacy-koszty',
}

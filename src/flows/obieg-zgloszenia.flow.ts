import {
  OdpowiedzJednostekWewnetrznych,
  WariantJednostekWewnetrznych,
} from '../components/jednostki-wewnetrzne.component';
import type { UstawieniaFiltrow } from '../components/panel-filtrow.component';
import type { NumeryParametryzacji, ParametryzacjaPage } from '../pages/parametryzacja.page';
import { dataZaDni, zbudujDaneUtworzenia, zbudujDaneZgloszenia } from '../data/builders/zgloszenie.builder';
import type { DaneLikwidowanejJednostki, DashboardPage } from '../pages/dashboard.page';
import { PodgladZgloszeniaPage } from '../pages/podglad-zgloszenia.page';
import { type DaneNowejJednostki, PoleZmiany } from '../pages/zgloszenie.page';

/**
 * Wieloosobowe kroki obiegu zgłoszenia (zgłaszający i administrator w osobnych kontekstach) wspólne dla scenariuszy
 * obsługi i utworzenia zgłoszeń (TS_21 – TS_35). Każdy krok kończy się na stanie biznesowym (status), nie na kliknięciu.
 */

/** Zgłoszenie zmiany nazwy długiej złożone przez zgłaszającego. */
export interface ZlozonaZmiana {
  /** Adres podglądu – do otwarcia w innym kontekście i do sprzątania. */
  adres: string;
  /** MPK główny zmienianej jednostki. */
  mpk: string;
  /** Nowa, unikalna nazwa długa (z datą i godziną) – identyfikuje zgłoszenie w kolejkach. */
  nazwaDluga: string;
}

/** Zgłoszenie likwidacji złożone przez zgłaszającego. */
export interface ZlozonaLikwidacja {
  adres: string;
  /** Dane jednostki sprzed likwidacji. */
  jednostka: DaneLikwidowanejJednostki;
}

/**
 * Zgłaszający składa zmianę nazwy długiej pierwszej wolnej jednostki; adres trafia od razu do listy sprzątania.
 * @param zglaszajacy - dashboard zgłaszającego
 * @param filtry - filtry Rejestru (np. aktywna JT)
 * @param doZamkniecia - lista zgłoszeń do zamknięcia po teście (`zgloszeniaDoZamkniecia`)
 * @param idPrzypadku - identyfikator przypadku do unikalnych wartości
 * @param dniDoZmiany - za ile dni od dziś zmiana ma obowiązywać
 * @returns adres, MPK i nowa nazwa długa
 */
export async function zlozZmiane(
  zglaszajacy: DashboardPage,
  filtry: UstawieniaFiltrow,
  doZamkniecia: string[],
  idPrzypadku: string,
  dniDoZmiany: number,
): Promise<ZlozonaZmiana> {
  const { nazwaDluga, uzasadnienie } = zbudujDaneZgloszenia(idPrzypadku);
  const { mpk, podglad } = await zglaszajacy.zglosZmianeNazwyDlugiejWolnejJednostki(
    filtry,
    nazwaDluga,
    uzasadnienie,
    dataZaDni(dniDoZmiany),
  );
  doZamkniecia.push(podglad.adres());
  return { adres: podglad.adres(), mpk, nazwaDluga };
}

/**
 * Zgłaszający składa likwidację pierwszej wolnej jednostki; adres trafia od razu do listy sprzątania.
 * @param zglaszajacy - dashboard zgłaszającego
 * @param filtry - filtry Rejestru (np. aktywna JT)
 * @param doZamkniecia - lista zgłoszeń do zamknięcia po teście
 * @param idPrzypadku - identyfikator przypadku do unikalnego uzasadnienia
 * @param dniDoLikwidacji - za ile dni od dziś likwidacja
 * @returns adres i dane jednostki sprzed likwidacji
 */
export async function zlozLikwidacje(
  zglaszajacy: DashboardPage,
  filtry: UstawieniaFiltrow,
  doZamkniecia: string[],
  idPrzypadku: string,
  dniDoLikwidacji: number,
): Promise<ZlozonaLikwidacja> {
  const { jednostka, podglad } = await zglaszajacy.zglosLikwidacjeWolnejJednostki(
    filtry,
    zbudujDaneZgloszenia(idPrzypadku).uzasadnienie,
    dataZaDni(dniDoLikwidacji),
  );
  doZamkniecia.push(podglad.adres());
  return { adres: podglad.adres(), jednostka };
}

/** Zgłoszenie utworzenia JT złożone przez zgłaszającego. */
export interface ZlozoneUtworzenie {
  adres: string;
  /** Nazwa pełna nowej jednostki (unikalna) – identyfikuje zgłoszenie w kolejkach. */
  nazwaPelna: string;
  /** Uzasadnienie kosztów (wpisywane tylko przy odpowiedzi „Tak” o ewidencję kosztów). */
  uzasadnienieKosztow: string;
  /** Nr budynku siedziby z buildera (unikalny w przebiegu) – do sprawdzania adresu na podglądzie i parametryzacji. */
  nrBudynku: string;
}

/**
 * Zgłaszający składa zgłoszenie utworzenia JT (kompletny formularz; nazwy i nr budynku z buildera).
 * Adres trafia od razu do listy sprzątania.
 * @param zglaszajacy - dashboard zgłaszającego
 * @param nowaJednostka - stałe pola nowej jednostki (obszar, pion, adres)
 * @param doSprzatania - lista zgłoszeń do wycofania / zamknięcia po teście
 * @param idPrzypadku - identyfikator przypadku do unikalnych wartości
 * @param kosztowe - odpowiedź na „Czy nr MPK ma służyć do ewidencji kosztów?” (true = „Tak” + uzasadnienie kosztów)
 * @returns adres zgłoszenia i nazwa pełna nowej jednostki
 */
export async function zlozUtworzenieJt(
  zglaszajacy: DashboardPage,
  nowaJednostka: DaneNowejJednostki,
  doSprzatania: string[],
  idPrzypadku: string,
  kosztowe: boolean,
): Promise<ZlozoneUtworzenie> {
  const { jednostka, uzasadnienie, uzasadnienieKosztow } = zbudujDaneUtworzenia(idPrzypadku, nowaJednostka);
  const formularz = await zglaszajacy.otworzFormularzUtworzeniaJt();
  await formularz.wypelnijNowaJednostke(jednostka);
  await formularz.ustawEwidencjeKosztow(kosztowe, uzasadnienieKosztow);
  const podglad = await formularz.wyslij(uzasadnienie);
  doSprzatania.push(podglad.adres());
  return {
    adres: podglad.adres(),
    nazwaPelna: jednostka.nazwaPelna,
    uzasadnienieKosztow,
    nrBudynku: jednostka.nrBudynku,
  };
}

/**
 * Zgłaszający składa zgłoszenie utworzenia jednostki typu z kafelka (np. KOC, SJO, Pion) z odpowiedzią „Nie” na
 * pytanie o jednostki wewnętrzne (gdy formularz je zawiera).
 * @param zglaszajacy - dashboard zgłaszającego
 * @param typ - typ jednostki w nazwie kafelka
 * @param nowaJednostka - stałe pola nowej jednostki
 * @param doSprzatania - lista zgłoszeń do sprzątania po teście
 * @param idPrzypadku - identyfikator przypadku
 * @param zPytaniemOJednostkiWewnetrzne - czy formularz typu zawiera pytanie o jednostki wewnętrzne (KOC, SJO)
 * @returns adres zgłoszenia i nazwa pełna nowej jednostki
 */
export async function zlozUtworzenieTypu(
  zglaszajacy: DashboardPage,
  typ: string,
  nowaJednostka: DaneNowejJednostki,
  doSprzatania: string[],
  idPrzypadku: string,
  zPytaniemOJednostkiWewnetrzne: boolean,
): Promise<ZlozoneUtworzenie> {
  const { jednostka, uzasadnienie, uzasadnienieKosztow } = zbudujDaneUtworzenia(idPrzypadku, nowaJednostka);
  const formularz = await zglaszajacy.otworzFormularzUtworzeniaTypu(typ);
  await formularz.wypelnijNowaJednostke(jednostka);
  if (zPytaniemOJednostkiWewnetrzne) {
    await formularz.jednostkiWewnetrzne.odpowiedz(OdpowiedzJednostekWewnetrznych.Nie);
  }
  const podglad = await formularz.wyslij(uzasadnienie);
  doSprzatania.push(podglad.adres());
  return {
    adres: podglad.adres(),
    nazwaPelna: jednostka.nazwaPelna,
    uzasadnienieKosztow,
    nrBudynku: jednostka.nrBudynku,
  };
}

/**
 * Zgłaszający składa utworzenie KOC / SJO z jednostkami wewnętrznymi dodanymi teraz („Tak – dodaję teraz”).
 * @param zglaszajacy - dashboard zgłaszającego
 * @param typ - typ jednostki w nazwie kafelka (KOC, SJO)
 * @param nowaJednostka - stałe pola nowej jednostki
 * @param doSprzatania - lista zgłoszeń do sprzątania
 * @param idPrzypadku - identyfikator przypadku
 * @param odpowiedzi - odpowiedź „Tak” / „Nie” na pytania (PS, MPK kosztowy, O-ZSI, statystyczna) każdej jednostki
 * @returns adres, nazwa pełna i nazwy jednostek wewnętrznych (kolejno od 1)
 */
export async function zlozUtworzenieZJednostkamiWewnetrznymi(
  zglaszajacy: DashboardPage,
  typ: string,
  nowaJednostka: DaneNowejJednostki,
  doSprzatania: string[],
  idPrzypadku: string,
  odpowiedzi: ('Tak' | 'Nie')[],
): Promise<ZlozoneUtworzenie & { nazwyWewnetrznych: string[] }> {
  const { jednostka, uzasadnienie, uzasadnienieKosztow } = zbudujDaneUtworzenia(idPrzypadku, nowaJednostka);
  const formularz = await zglaszajacy.otworzFormularzUtworzeniaTypu(typ);
  await formularz.wypelnijNowaJednostke(jednostka);
  const sekcja = formularz.jednostkiWewnetrzne;
  await sekcja.odpowiedz(OdpowiedzJednostekWewnetrznych.Tak);
  await sekcja.wybierzWariant(WariantJednostekWewnetrznych.DodajeTeraz);
  const nazwyWewnetrznych = Array.from(odpowiedzi.keys(), (i) => `${jednostka.nazwaPelna} – JW ${i + 1}`);
  for (const [i, odpowiedz] of odpowiedzi.entries()) {
    if (i > 0) {
      await sekcja.dodajKolejna();
    }
    await sekcja.wypelnij(i + 1, nazwyWewnetrznych[i] ?? '', odpowiedz);
  }
  const podglad = await formularz.wyslij(uzasadnienie);
  doSprzatania.push(podglad.adres());
  return {
    adres: podglad.adres(),
    nazwaPelna: jednostka.nazwaPelna,
    uzasadnienieKosztow,
    nrBudynku: jednostka.nrBudynku,
    nazwyWewnetrznych,
  };
}

/**
 * Wpisuje numery z SAP, zapisuje parametryzację i kończy zgłoszenie utworzenia („Zakończ” + potwierdzenie).
 * @param parametryzacja - otwarty ekran parametryzacji
 * @param numery - numery i wybory list
 * @returns podgląd zakończonego zgłoszenia
 */
export async function sparametryzujIZakoncz(
  parametryzacja: ParametryzacjaPage,
  numery: NumeryParametryzacji,
): Promise<PodgladZgloszeniaPage> {
  await parametryzacja.wpiszNumery(numery);
  await parametryzacja.zapisz();
  const podglad = new PodgladZgloszeniaPage(parametryzacja.page);
  await podglad.expectLoaded();
  await podglad.zakonczUtworzenie();
  return podglad;
}

/**
 * Administrator realizuje zgłoszenie zmiany: przejęcie, akceptacja, „Zapisz zmiany w jednostce” (= zakończenie).
 * @param administrator - dashboard Administratora
 * @param adres - adres podglądu
 * @returns podgląd zakończonego zgłoszenia
 */
export async function zrealizujZmiane(administrator: DashboardPage, adres: string): Promise<PodgladZgloszeniaPage> {
  const zmianaDanych = await (await przejmij(administrator, adres)).zaakceptuj();
  return zmianaDanych.zapiszZmianyWJednostce();
}

/**
 * Administrator przejmuje i akceptuje zgłoszenie utworzenia (bez okna – dev 23.11.2026), a potem otwiera parametryzację.
 * @param administrator - dashboard Administratora
 * @param adres - adres podglądu
 * @returns ekran parametryzacji
 */
export async function przejmijIOtworzParametryzacje(
  administrator: DashboardPage,
  adres: string,
): Promise<ParametryzacjaPage> {
  const podglad = await przejmij(administrator, adres);
  await podglad.zaakceptujUtworzenie();
  return podglad.otworzParametryzacje();
}

/**
 * Administrator przejmuje zgłoszenie z jego podglądu (status „W realizacji”).
 * @param administrator - dashboard Administratora
 * @param adres - adres podglądu
 * @returns podgląd przejętego zgłoszenia w kontekście Administratora
 */
export async function przejmij(administrator: DashboardPage, adres: string): Promise<PodgladZgloszeniaPage> {
  const podglad = await administrator.otworzZgloszenie(adres);
  await podglad.przejmij();
  return podglad;
}

/**
 * Administrator przejmuje i zwraca zgłoszenie do poprawy (status „Zwrócone do poprawy”).
 * @param administrator - dashboard Administratora
 * @param adres - adres podglądu
 * @param komentarz - komentarz zwrotu
 * @returns podgląd zgłoszenia w kontekście Administratora
 */
export async function przejmijIZwroc(
  administrator: DashboardPage,
  adres: string,
  komentarz: string,
): Promise<PodgladZgloszeniaPage> {
  const podglad = await przejmij(administrator, adres);
  await podglad.zwrocDoPoprawy(komentarz);
  return podglad;
}

/**
 * Zgłaszający poprawia zwrócone zgłoszenie (nowa nazwa długa z buildera) i wysyła je ponownie („Zarejestrowane”).
 * @param zglaszajacy - dashboard zgłaszającego
 * @param adres - adres podglądu
 * @param idPrzypadku - identyfikator przypadku do unikalnej nazwy
 * @returns podgląd po ponownym wysłaniu i poprawiona nazwa długa
 */
export async function poprawIWyslij(
  zglaszajacy: DashboardPage,
  adres: string,
  idPrzypadku: string,
): Promise<{ podglad: PodgladZgloszeniaPage; nazwaDluga: string }> {
  const { nazwaDluga } = zbudujDaneZgloszenia(`${idPrzypadku} POPR`);
  const formularz = await (await zglaszajacy.otworzZgloszenie(adres)).popraw();
  await formularz.zmien(PoleZmiany.NazwaDluga, nazwaDluga);
  return { podglad: await formularz.wyslijPonownie(), nazwaDluga };
}

/**
 * Administrator przejmuje i akceptuje zgłoszenie; aplikacja otwiera ekran realizacji, który zostaje bez zapisu.
 * Podgląd zgłoszenia jest otwierany ponownie (status „Zaakceptowane”).
 * @param administrator - dashboard Administratora
 * @param adres - adres podglądu
 * @returns podgląd zaakceptowanego zgłoszenia w kontekście Administratora
 */
export async function przejmijIZaakceptuj(administrator: DashboardPage, adres: string): Promise<PodgladZgloszeniaPage> {
  await (await przejmij(administrator, adres)).zaakceptuj();
  return administrator.otworzZgloszenie(adres);
}

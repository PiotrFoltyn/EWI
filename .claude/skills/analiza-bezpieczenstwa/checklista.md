# Checklista kontroli bezpieczeństwa EWI (OutSystems)

Oznaczenia: **[P]** – pasywna (obserwacja), **[A]** – aktywna (wymaga zgody z sekcji 0 SKILL.md). W nawiasie kategoria OWASP Top 10:2021 / ASVS 4.0.3.

Najważniejsza zasada OutSystems: **wszystko, co jest w ekranie (Reactive/Traditional), jest po stronie klienta**. `Visible`, `Enabled`, ukryte menu i `CheckRole` w Client Action nie są zabezpieczeniem – liczy się sprawdzenie roli w Server Action / Data Action / Aggregate wywoływanym przez `screenservices`.

## A. Kontrola dostępu i uprawnienia (A01 / ASVS V4)

| #   | Kontrola                                                                                                                                                                                                                                             | Typ |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| A1  | Ekrany z `moduleinfo` niedostępne w menu roli otwierane bezpośrednio przez URL (Użytkownik podstawowy → ekrany Zarządzania, Parametryzacji, Importu, Raportów administracyjnych). Oczekiwane: przekierowanie / brak danych, nie sam ukryty przycisk. | A   |
| A2  | Odtworzenie `DataAction`/`Action` z `screenservices` wykonanych przez Administratora w sesji Użytkownika podstawowego (zapis słownika, parametryzacja, import, akceptacja, przejęcie zgłoszenia). Oczekiwane: błąd uprawnień z serwera.              | A   |
| A3  | IDOR: podgląd / edycja / wycofanie cudzego zgłoszenia przez zmianę identyfikatora w URL lub `inputParameters` („Moje zgłoszenia” – tylko własne, TS49). Sprawdzaj **pojedyncze sąsiednie ID**, bez enumeracji.                                       | A   |
| A4  | Poufność zmian przyszłych (TS37): czy Data Action zwraca przyszłe zmiany roli, która nie powinna ich widzieć, nawet jeśli ekran ich nie pokazuje (porównaj JSON odpowiedzi z widokiem).                                                              | P/A |
| A5  | Rozdział ról w obiegu: ten sam użytkownik zgłasza i akceptuje / akceptuje koszty dwukrotnie; pominięcie etapu przez bezpośrednie wywołanie akcji zmiany statusu.                                                                                     | A   |
| A6  | Mass assignment: dodanie / zmiana pól w strukturze zapisu (`Status`, `CreatedBy`, `JednostkaId`, flagi akceptacji) w żądaniu zapisu formularza.                                                                                                      | A   |
| A7  | Wywołania bez sesji: odtworzenie Data Action po wylogowaniu i w kontekście bez cookies (oczekiwane 401/403 lub `Not logged in`).                                                                                                                     | A   |
| A8  | REST API modułu (`/EWI/rest/...`, `swagger.json`): czy są wystawione, jakie uwierzytelnianie, czy dostępne anonimowo.                                                                                                                                | P/A |

## B. Uwierzytelnianie i sesja (A07 / ASVS V2, V3)

| #   | Kontrola                                                                                                                                              | Typ |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| B1  | Flagi cookies sesji: `Secure`, `HttpOnly` (cookie sesji), `SameSite`; czas życia; brak danych w cookies poza identyfikatorami (wartości nie zapisuj). | P   |
| B2  | Komunikaty logowania nie zdradzają, czy login istnieje (zły login vs złe hasło – ten sam komunikat i podobny czas odpowiedzi).                        | A   |
| B3  | Blokada / opóźnienie po nieudanych próbach – **tylko na koncie wskazanym przez użytkownika**, maksymalnie tyle prób, ile wynosi deklarowany próg + 1. | A   |
| B4  | Wylogowanie unieważnia sesję po stronie serwera (odtworzenie żądania ze starą sesją po wylogowaniu).                                                  | A   |
| B5  | Wygaszanie sesji po bezczynności (wartość z konfiguracji / wymagań; nie czekaj godzinami – zapytaj o ustawienie).                                     | P   |
| B6  | Nowy identyfikator sesji po zalogowaniu (session fixation): porównaj, czy cookies sesji zmieniają się po logowaniu – bez zapisywania wartości.        | P   |
| B7  | Token CSRF (`X-CSRFToken`) wymagany w akcjach zmieniających stan: odtworzenie żądania bez nagłówka / z tokenem z innej sesji.                         | A   |
| B8  | Formularz logowania: `autocomplete`, przesyłanie tylko POST przez HTTPS, brak hasła w URL / logach konsoli.                                           | P   |

## C. Walidacja danych wejściowych i wstrzyknięcia (A03 / ASVS V5)

Pola docelowe: nazwy i opisy jednostek, uzasadnienia zgłoszeń, komentarze zwrotu / odrzucenia, pozycje słowników, wyszukiwarka i filtry Rejestru, parametry URL.

| #   | Kontrola                                                                                                                                                                                                                                                                                              | Typ |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| C1  | Stored XSS: marker `<i>bz-…</i>` i `"><svg onload=console.log('bz-…')>` w polach tekstowych; sprawdź miejsca wyświetlania: karta jednostki, historia zmian, historia zgłoszenia, tabele, podpowiedzi, raporty HTML. Szczególnie widgety `Expression` z `Escape Content = No` i `HTML` / `InjectHTML`. | A   |
| C2  | Reflected / DOM XSS: parametry URL ekranów i fraza wyszukiwania (zapamiętywana w localStorage i wyświetlana ponownie).                                                                                                                                                                                | A   |
| C3  | SQL injection: `'`, `''`, `' OR '1'='1` w wyszukiwarce i filtrach – obserwuj błędy i zmianę liczby wyników. Ryzyko tylko w Advanced SQL z `Expand Inline = Yes`. Bez DML/DDL i długich opóźnień.                                                                                                      | A   |
| C4  | Walidacja po stronie serwera: wartości odrzucane przez formularz (długość, format identyfikatora, daty, unikalność – TS36) wysłane bezpośrednio do akcji zapisu.                                                                                                                                      | A   |
| C5  | Wstrzyknięcia w e-maile powiadomień (TS24): tylko jeśli adresaci są skrzynkami testowymi zespołu – inaczej pomiń i wpisz do „niesprawdzone”.                                                                                                                                                          | A   |

## D. Pliki – import i eksport (A03, A04, A05 / ASVS V12)

| #   | Kontrola                                                                                                                                                                                                                                 | Typ |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| D1  | Import jednostek / słowników SAP: plik o złym rozszerzeniu, zmienione rozszerzenie (`.txt` → `.xlsx`), niezgodny `Content-Type`, plik pusty, plik nieznacznie ponad limit rozmiaru. Oczekiwane: czytelne odrzucenie, brak stack trace.   | A   |
| D2  | XXE w `.xlsx` (archiwum XML): tylko **wewnętrzna, nierekurencyjna** encja jako znacznik; bez encji zewnętrznych, bez URL, bez „billion laughs”.                                                                                          | A   |
| D3  | Formula injection w eksportach (raport własny TS11, raporty standardowe TS40, pliki dla odbiorców TS10/TS41): wartość `=1+1` / `@SUM(1,1)` zapisana w polu jednostki → czy w eksporcie jest formułą. Bez `HYPERLINK`, `WEBSERVICE`, DDE. | A   |
| D4  | Pobieranie plików: czy link / akcja pobrania pliku innego użytkownika lub roli działa po zmianie identyfikatora (IDOR plików, odtworzenie plików TS54).                                                                                  | A   |
| D5  | Nazwy plików: znaki specjalne / `../` w nazwie wgrywanego pliku – jak są wyświetlane i zapisywane.                                                                                                                                       | A   |

## E. Konfiguracja i nagłówki (A05 / ASVS V14)

| #   | Kontrola                                                                                                                                                                                                                           | Typ |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| E1  | Nagłówki: `Strict-Transport-Security`, `Content-Security-Policy` (OutSystems: Security → CSP w LifeTime/Service Center), `X-Content-Type-Options`, `X-Frame-Options` / `frame-ancestors`, `Referrer-Policy`, `Permissions-Policy`. | P   |
| E2  | Clickjacking: czy ekran logowania i formularze dają się osadzić w `iframe` (sprawdzenie na podstawie nagłówków; strona testowa tylko lokalnie).                                                                                    | P   |
| E3  | Obsługa błędów: wymuszony błąd (zły parametr, nieistniejące ID) nie pokazuje stack trace, nazw modułów, zapytań SQL, wersji platformy.                                                                                             | A   |
| E4  | Ujawnianie informacji: nagłówki wersji serwera, `moduleservices/moduleversioninfo`, komentarze i adresy wewnętrzne w `scripts/*.js`, mapy źródeł.                                                                                  | P   |
| E5  | CORS na `screenservices` i `rest`: `Access-Control-Allow-Origin` z dowolnym originem + `Allow-Credentials`.                                                                                                                        | P   |
| E6  | HTTP → HTTPS: przekierowanie i brak treści po HTTP.                                                                                                                                                                                | P   |

## F. Logika biznesowa (A04 / ASVS V11)

| #   | Kontrola                                                                                                                                                                             | Typ |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --- |
| F1  | Przejścia statusów zgłoszenia niezgodne z modelem (np. Robocze → Zrealizowane, zmiana po odrzuceniu / wycofaniu) przez bezpośrednie wywołanie akcji.                                 | A   |
| F2  | Ograniczenia zgłoszeń (TS17): drugie zgłoszenie na tę samą jednostkę, zgłoszenie na jednostkę w likwidacji – wysłane z pominięciem walidacji klienta.                                | A   |
| F3  | Wyścigi: dwukrotne szybkie kliknięcie akceptacji / przejęcia (dwa żądania, nie seria) – czy powstają duplikaty lub podwójna realizacja.                                              | A   |
| F4  | Unikalność identyfikatorów (TS36) wymuszana po stronie serwera, nie tylko w formularzu.                                                                                              | A   |
| F5  | Integracje (SAP, Alnova): czy użytkownik bez uprawnień może wyzwolić wysyłkę – sprawdzaj **tylko istnienie kontroli uprawnień** (odpowiedź błędu), nigdy nie doprowadzaj do wysyłki. | A   |

## G. Ochrona danych (A02, A04 / ASVS V8)

| #   | Kontrola                                                                                                                              | Typ |
| --- | ------------------------------------------------------------------------------------------------------------------------------------- | --- |
| G1  | Nadmiarowe dane w odpowiedziach Data Action / Aggregate (pełne encje, dane osobowe, e-maile, loginy, pola niewyświetlane na ekranie). | P   |
| G2  | Dane wrażliwe w `localStorage` / `sessionStorage` (ClientVars), w URL i w tytułach stron.                                             | P   |
| G3  | Dane osobowe w logach konsoli przeglądarki i komunikatach błędów.                                                                     | P   |
| G4  | Cache: nagłówki `Cache-Control` dla odpowiedzi z danymi i pobieranych plików (`no-store` dla danych poufnych).                        | P   |

## Rekomendacje typowe dla OutSystems (do raportu)

- Sprawdzenie roli w każdej Server Action / Data Action (`Check<Rola>Role(GetUserId())`), ustawienie ról na ekranach (Authorization → Accessible by), nie tylko `Visible`.
- Filtrowanie danych w Aggregate po stronie serwera (warunek na użytkownika / rolę), zwracanie tylko potrzebnych atrybutów (Data Action ze strukturą wyjściową zamiast całych encji).
- `Escape Content = Yes` w Expression, unikanie `InjectHTML` z danymi użytkownika; `EncodeSql` / parametry zamiast `Expand Inline`.
- Konfiguracja CSP i HSTS w LifeTime (Security Settings), `HTTP Security = SSL/TLS` dla modułu i integracji.
- Walidacja plików po stronie serwera (rozszerzenie, sygnatura, rozmiar, liczba wierszy), parser bez rozwijania encji zewnętrznych; prefiks `'` dla wartości zaczynających się od `= + - @` w eksportach.
- Ograniczenie danych w Client Variables, wygaszanie sesji zgodne z polityką banku.

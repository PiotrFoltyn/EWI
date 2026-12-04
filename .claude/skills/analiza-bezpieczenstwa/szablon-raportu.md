# Raport z analizy bezpieczeństwa – EWI

> **POUFNE** – zawiera informacje o podatnościach systemu bankowego. Dystrybucja tylko w ustalonym kanale projektu.

## 1. Informacje ogólne

| Pole                 | Wartość                                                |
| -------------------- | ------------------------------------------------------ |
| Aplikacja / moduł    | EWI                                                    |
| Środowisko           | dev – `https://sourceful-dev.outsystemscloud.com/EWI/` |
| Okres testów         | RRRR-MM-DD GG:MM – RRRR-MM-DD GG:MM                    |
| Zgoda na testy       | kto, kiedy, zakres (aktywne / tylko pasywne)           |
| Zakres               | obszary A–G objęte analizą                             |
| Konta / role         | role użyte w testach (bez loginów i haseł)             |
| Wykonujący           | Sourceful (z asystą Claude Code)                       |
| Standard odniesienia | OWASP Top 10:2021, OWASP ASVS 4.0.3 L2                 |

## 2. Podsumowanie

- Liczba znalezisk wg ważności: Krytyczne X, Wysokie X, Średnie X, Niskie X, Informacyjne X.
- 3–5 zdań dla kierownictwa: najważniejsze ryzyka i rekomendowane priorytety.

## 3. Powierzchnia ataku

- Ekrany i role (tabela: ekran, URL, role z dostępem wg macierzy, role z dostępem faktycznym).
- Akcje serwera (`screenservices`) i REST – lista z oceną, czy sprawdzają rolę.
- Pliki: import, eksport, pobieranie.
- Integracje: SAP, Alnova, e-mail.

## 4. Znaleziska

### BZ-NN: <krótki tytuł>

| Pole        | Wartość                                                    |
| ----------- | ---------------------------------------------------------- |
| Ważność     | Krytyczna / Wysoka / Średnia / Niska / Informacyjna        |
| CVSS 3.1    | wynik + wektor                                             |
| Kategoria   | OWASP A0X:2021 – nazwa; ASVS Vx.y.z                        |
| Kontrola    | identyfikator z checklisty (np. A2)                        |
| Lokalizacja | ekran / akcja serwera / pole                               |
| Rola        | rola, w której kontekście wykryto                          |
| Status      | Potwierdzone / Do weryfikacji / Zgodne z ustaleniem (P-xx) |

**Opis** – co jest nie tak.

**Kroki odtworzenia** – ponumerowane, z danymi testowymi (marker `bz-…`), bez wartości cookies i tokenów.

**Dowód** – fragment żądania / odpowiedzi lub zrzut ekranu, zredagowany (`[ZREDAGOWANO]`).

**Wpływ** – skutek biznesowy w kontekście banku (poufność struktury organizacyjnej, integralność danych przekazywanych do SAP, rozliczalność).

**Rekomendacja** – konkretna zmiana w OutSystems.

## 5. Kontrole bez uwag

Tabela: kontrola z checklisty, wynik „OK”, krótki dowód (np. „403 dla Użytkownika podstawowego”).

## 6. Niesprawdzone

Tabela: kontrola, powód (brak konta roli, brak zgody na testy aktywne, poza zakresem, ryzyko wysyłki do systemu zewnętrznego).

## 7. Dane pozostawione w środowisku

Lista rekordów z markerem `bz-`, których nie udało się usunąć, oraz zmienione ustawienia do przywrócenia.

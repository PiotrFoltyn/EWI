import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { crc32 } from 'node:zlib';

/** Plik wewnątrz archiwum ZIP. */
interface WpisZip {
  nazwa: string;
  dane: Buffer;
}

/**
 * Buduje archiwum ZIP bez kompresji (metoda „stored”) – wystarcza do minimalnego pliku xlsx, a rozmiar archiwum
 * jest przewidywalny (suma danych + nagłówki), co pozwala tworzyć pliki o zadanym rozmiarze.
 * @param wpisy - pliki archiwum
 * @returns bufor archiwum
 */
function zbudujZip(wpisy: WpisZip[]): Buffer {
  const lokalne: Buffer[] = [];
  const centralne: Buffer[] = [];
  let przesuniecie = 0;
  for (const { nazwa, dane } of wpisy) {
    const nazwaBajty = Buffer.from(nazwa, 'utf8');
    const suma = crc32(dane);
    const naglowek = Buffer.alloc(30);
    naglowek.writeUInt32LE(0x04034b50, 0);
    naglowek.writeUInt16LE(20, 4);
    naglowek.writeUInt32LE(suma, 14);
    naglowek.writeUInt32LE(dane.length, 18);
    naglowek.writeUInt32LE(dane.length, 22);
    naglowek.writeUInt16LE(nazwaBajty.length, 26);
    lokalne.push(naglowek, nazwaBajty, dane);
    const wpisCentralny = Buffer.alloc(46);
    wpisCentralny.writeUInt32LE(0x02014b50, 0);
    wpisCentralny.writeUInt16LE(20, 4);
    wpisCentralny.writeUInt16LE(20, 6);
    wpisCentralny.writeUInt32LE(suma, 16);
    wpisCentralny.writeUInt32LE(dane.length, 20);
    wpisCentralny.writeUInt32LE(dane.length, 24);
    wpisCentralny.writeUInt16LE(nazwaBajty.length, 28);
    wpisCentralny.writeUInt32LE(przesuniecie, 42);
    centralne.push(wpisCentralny, nazwaBajty);
    przesuniecie += naglowek.length + nazwaBajty.length + dane.length;
  }
  const katalog = Buffer.concat(centralne);
  const koniec = Buffer.alloc(22);
  koniec.writeUInt32LE(0x06054b50, 0);
  koniec.writeUInt16LE(wpisy.length, 8);
  koniec.writeUInt16LE(wpisy.length, 10);
  koniec.writeUInt32LE(katalog.length, 12);
  koniec.writeUInt32LE(przesuniecie, 16);
  return Buffer.concat([...lokalne, katalog, koniec]);
}

/**
 * Minimalny poprawny skoroszyt xlsx z jednym arkuszem i wierszem nagłówków w podanym wierszu.
 * @param naglowki - nazwy kolumn
 * @param wierszNaglowkow - numer wiersza nagłówków (od 1, jak w Excelu)
 * @returns pliki skoroszytu (bez dopełnienia)
 */
function plikiSkoroszytu(naglowki: string[], wierszNaglowkow: number): WpisZip[] {
  // Adres komórki (np. „A4”) jest wymagany przez czytniki xlsx; obsługiwane kolumny A–Z (wystarczy na nagłówki testowe).
  const komorki = naglowki
    .map(
      (nazwa, i) =>
        `<c r="${String.fromCharCode(65 + i)}${wierszNaglowkow}" t="inlineStr"><is><t>${nazwa.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</t></is></c>`,
    )
    .join('');
  const xml = (tresc: string): Buffer =>
    Buffer.from(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${tresc}`, 'utf8');
  return [
    {
      nazwa: '[Content_Types].xml',
      dane: xml(
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="bin" ContentType="application/octet-stream"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
      ),
    },
    {
      nazwa: '_rels/.rels',
      dane: xml(
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      ),
    },
    {
      nazwa: 'xl/workbook.xml',
      dane: xml(
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Arkusz1" sheetId="1" r:id="rId1"/></sheets></workbook>',
      ),
    },
    {
      nazwa: 'xl/_rels/workbook.xml.rels',
      dane: xml(
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
      ),
    },
    {
      nazwa: 'xl/worksheets/sheet1.xml',
      dane: xml(
        `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="${wierszNaglowkow}">${komorki}</row></sheetData></worksheet>`,
      ),
    },
  ];
}

/**
 * Zapisuje testowy plik xlsx (nagłówki bez danych). Z `rozmiarBajtow` dopełnia archiwum losowym, nieskompresowanym
 * plikiem binarnym do dokładnie podanego rozmiaru – do testów limitu rozmiaru importu.
 * @param sciezka - ścieżka docelowa (katalog wyników testu)
 * @param naglowki - nazwy kolumn
 * @param wierszNaglowkow - numer wiersza nagłówków
 * @param rozmiarBajtow - docelowy rozmiar pliku (opcjonalnie)
 * @returns ścieżka zapisanego pliku
 */
export async function zapiszXlsxTestowy(
  sciezka: string,
  naglowki: string[],
  wierszNaglowkow: number,
  rozmiarBajtow?: number,
): Promise<string> {
  const pliki = plikiSkoroszytu(naglowki, wierszNaglowkow);
  let archiwum = zbudujZip(pliki);
  if (rozmiarBajtow !== undefined) {
    const nazwaDopelnienia = 'xl/dopelnienie.bin';
    // Wpis dopełnienia dodaje: nagłówek lokalny (30) + centralny (46) + 2 × nazwa.
    const narzut = 30 + 46 + 2 * Buffer.byteLength(nazwaDopelnienia);
    const dopelnienie = rozmiarBajtow - archiwum.length - narzut;
    if (dopelnienie < 0) {
      throw new Error(`Rozmiar ${rozmiarBajtow} B mniejszy niż minimalny plik xlsx (${archiwum.length + narzut} B)`);
    }
    archiwum = zbudujZip([...pliki, { nazwa: nazwaDopelnienia, dane: randomBytes(dopelnienie) }]);
  }
  await writeFile(sciezka, archiwum);
  return sciezka;
}

/**
 * Zapisuje plik o dowolnym rozszerzeniu z losową treścią (np. „.xls” – walidacja po rozszerzeniu).
 * @param sciezka - ścieżka docelowa
 * @param rozmiarBajtow - rozmiar pliku
 * @returns ścieżka zapisanego pliku
 */
export async function zapiszPlikLosowy(sciezka: string, rozmiarBajtow: number): Promise<string> {
  await writeFile(sciezka, randomBytes(rozmiarBajtow));
  return sciezka;
}

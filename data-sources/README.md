# Źródła danych POI

Questy w grze (POI) pochodzą wyłącznie z **Katalogu Otwartych Danych Gdańska**
(https://ckan.multimediagdansk.pl/dataset). Dane pobrano 10.12.2026.

Plik `assets/data/pois-seed.json` jest generowany skryptem i dołączany do aplikacji,
dzięki czemu gra działa offline już przy pierwszym uruchomieniu.

```
node scripts/build-poi-seed.mjs
```

## Wymagane zbiory a dostępne dane

Wymagania projektu (wariant C) wskazują trzy kategorie: punkty widokowe, zabytki
i pomniki przyrody. Mechanika gry (mgła wojny w promieniu 25 m) wymaga dokładnych
współrzędnych każdego obiektu. Przegląd wszystkich 67 zbiorów katalogu dał taki wynik:

| Kategoria | Zbiór w katalogu | Współrzędne | Użyty w grze |
|---|---|---|---|
| Pomniki przyrody | [Wykaz pomników przyrody w Gdańsku](https://ckan.multimediagdansk.pl/dataset/wykaz-pomnikow-przyrody-w-gdansku) (XLSX, stan 2018) | **tak** – w kolumnie „Położenie na mapie” (linki Google Maps) | **tak** |
| Zabytki | [Ewidencja zabytków w Gdańsku](https://ckan.multimediagdansk.pl/dataset/ewidencja-zabytkow-gdansk) (CSV) | **nie** – tylko adres (ulica, numer) | nie |
| Punkty widokowe | **brak zbioru w katalogu** | – | nie |

Zdecydowaliśmy się używać tylko danych, których położenie pochodzi bezpośrednio ze źródła.
Ręczne uzupełnianie lub zgadywanie współrzędnych dawałoby dane niemożliwe do zweryfikowania.

## Pomniki przyrody – przetwarzanie

Plik: `pomniki-przyrody-2018.csv` (oryginalny XLSX zapisany jako CSV).

Jedyna różnica względem XLSX: w 12 komórkach kolumny „Numer Pomnika Przyrody” Excel
zamienił numery w formacie `numer-rok` na daty (format `mmm-yy`, np. `1-2011` → 1.01.2011).
Przy konwersji przywrócono je do postaci `1-2011` … `12-2018`, zgodnej z niezmienionymi
komórkami `13-2018` i `14-2018`.
Kolumny: Lp. drzewa, Lp. pomnika przyrody, Numer Pomnika Przyrody, Nazwa polska,
Nazwa łacińska, Dzielnica, Położenie, Szczegóły położenia, Położenie na mapie.

Reguły generatora:

- **Współrzędne** odczytywane z linku Google Maps (`!3d<lat>!4d<lng>`); 3 starsze linki
  w formacie stopnie + minuty (`54°21.807 N 18°38.413 E`) są przeliczane na stopnie dziesiętne.
- **Grupy drzew** objęte jednym numerem pomnika tworzą jeden POI (położenie pierwszego drzewa).
- **Pominięte** pomniki na posesjach prywatnych (2) – gracz nie może do nich podejść na 25 m.
- **Kontrola poprawności**: współrzędne spoza obszaru Gdańska są odrzucane.
- **XP**: 10 za każdy pomnik przyrody.
- **Wersja seeda** = skrót SHA-1 z treści; aplikacja importuje dane ponownie tylko przy zmianie wersji.

Wynik: **169 POI** w kategorii `NATURE`.

## Zabytki – dlaczego nie są w grze

Plik `gdansk-zabytki.csv` (7271 pozycji) zawiera kolumny: Lp, Ulica, Nr, Obiekt,
Nr rej. zabytków. Nie ma w nim współrzędnych. Część pozycji nie ma też numeru domu
(np. Złota Brama: „Długa”), a duże obiekty (forty, kościoły) nie mają jednego punktu
wejścia, więc nawet geokodowanie adresu nie zapewni dokładności 25 m.
Plik zostaje w repozytorium jako udokumentowane źródło.

## Rozszerzenie w przyszłości

Model danych i baza obsługują wszystkie kategorie z wymagań
(`MONUMENT`, `HISTORICAL`, `VIEWPOINT`, `NATURE`, `TOURISM`).
Gdy w katalogu pojawią się zbiory zabytków lub punktów widokowych ze współrzędnymi,
wystarczy dopisać ich obsługę w `scripts/build-poi-seed.mjs` i ponownie wygenerować seed.

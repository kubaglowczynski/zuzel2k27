# Żużel 3D

Gra żużlowa w przeglądarce. Three.js r128, bez narzędzi budujących.

## Co jest w środku

    index.html          gra — tryb biegu, treningu i meczu ligowego
    test-modelu.html    motocykl i zawodnik z bliska: animacje, widoki, zgłaszanie uwag
    podglad.html        podgląd poprzedniego modelu zawodnika (gra go już nie używa)
    js/gra.js           cały kod gry
    js/jakosc.js        poziomy grafiki i automatyczne dopasowanie do sprzętu
    js/swiatlo.js       oświetlenie, odbicia, cienie masztów, tonacja obrazu
    js/stadion.js       wspólne klocki (bandy, maszty, telebim, kibice, murawa) i stadion klubowy
    js/stadion-glowny.js  główny stadion gry
    js/animacja.js      ruch zawodnika i motocykla: pozy, bezwładność, praca kół
    js/obsluga.js       ludzie na stadionie: kierownik startu, wirażowi, panie z tablicami
    js/ai.js            rywale: technika jazdy i taktyka
    js/liga.js          kariera od strony obliczeń: terminarz, szybkie mecze, tabele, turnieje, zima
    js/kariera.js       kariera jednego zawodnika: stan, rozwój, kontrakty, ekrany, zapis
    js/motocykl.js      motocykl budowany w kodzie i jego malowanie
    js/zuzlowiec.js     zawodnik: kombinezon, kask, buty
    js/zawodnik3d.js    ustawianie kości zawodnika do pozy
    js/kevlar.js        kombinezon poprzedniego modelu, tylko dla podglad.html
    modele/             siatki zawodnika i ludzi na stadionie, tekstury

## Uruchomienie w VS Code (zalecane)

1. **Otwórz w VS Code ten katalog** — nie katalog nadrzędny. Ścieżki są
   względne, więc korzeń serwera musi wypadać tam, gdzie leży `index.html`.
   W VS Code: File → Open Folder → wskaż `zuzel-3d`.
2. Zainstaluj rozszerzenie **Live Server** (Ritwick Dey). Po otwarciu katalogu
   VS Code sam je zaproponuje — jest wpisane w `.vscode/extensions.json`.
3. Kliknij prawym na `podglad.html` → **Open with Live Server**.
   Albo przycisk **Go Live** na dolnym pasku.

Otworzy się `http://127.0.0.1:5500/podglad.html`. Gra jest pod `/index.html`.

W `.vscode/settings.json` jest już ustawiony port 5500 i wyłączone
przeładowywanie przy zmianie plików modelu — bez tego Live Server
przeładowywałby stronę przy każdym dotknięciu tekstury.

## Uruchomienie bez VS Code

Gra i strony podglądu **wymagają serwera**, bo przeglądarka blokuje wczytywanie
modelu z adresu `file://` (otwarta dwuklikiem gra ruszy, ale na modelu z brył).
Wystarczy jedna komenda w katalogu projektu:

    python3 -m http.server 8000

potem `http://localhost:8000/index.html`. Alternatywnie `npx serve`.

## Publikacja na GitHub Pages

Działa bez żadnych zmian w kodzie — to zwykłe pliki statyczne, a Pages
serwuje je po HTTPS, więc znika problem z `file://`.

1. Utwórz repozytorium i wrzuć całą zawartość tego katalogu do korzenia.
2. Settings → Pages → Source: **Deploy from a branch**, gałąź `main`, katalog `/ (root)`.
3. Po chwili strona będzie pod `https://<login>.github.io/<repozytorium>/`.

### Na co uważać

- **Wielkość liter w nazwach plików ma znaczenie.** Serwer Pages działa na
  Linuksie, więc `Modele/Zawodnik.gltf` nie zadziała, choć lokalnie na
  Windowsie czy macOS działało. Wszystkie ścieżki w projekcie są małymi literami.
- **Ścieżki muszą być względne** — `modele/zawodnik.gltf`, nigdy `/modele/...`.
  Ukośnik na początku wskazuje korzeń domeny, a projekt leży w podkatalogu.
- Repozytorium musi być publiczne (albo konto płatne).
- Limity Pages: 1 GB na repozytorium, 100 GB transferu miesięcznie —
  ten projekt waży 5 MB, więc nie ma tematu.
- Git LFS nie jest potrzebny przy tych rozmiarach.
- Po wypchnięciu zmian odświeżenie strony potrafi potrwać minutę.

## Motocykl i zawodnik

Motocykl w całości powstaje w kodzie (`js/motocykl.js`), a zawodnik z siatki
`modele/zuzlowiec.glb` (na niskiej grafice `zuzlowiec-lekki.glb`), do której
`js/zuzlowiec.js` dokłada kask. Kombinezon, kask i osłony są malowane w locie:
barwa klubu, barwa dodatkowa na lamówkach, kolor kasku, numer i nazwisko.
Sponsorzy są zmyśleni.

Model wczytuje się w tle. **Dopóki nie jest gotowy — albo gdyby się nie wczytał —
gra używa motocykla i zawodnika z prostych brył.** Klawisz **N** przełącza między
jednym a drugim od następnego biegu. Gotowe maszyny czekają w zapasie (`Garaz`
w `js/gra.js`, najwyżej osiem), więc powtórka biegu nie maluje ich od nowa.

Punkty, których trzyma się zawodnik (manetki, podnóżki, wysokość osi), podaje
`Motocykl.KOTWY`. Po zmianie kształtu motocykla wystarczy poprawić je tam.

`test-modelu.html` pokazuje to samo z bliska; kliknięta część dostaje numer
i pole na uwagę. Tak jak gra wymaga serwera: Live Server w VS Code albo
`python3 -m http.server`.

Siatka ciała to przerobiony model „Racer Bike/Car” (Subhash5922j, Sketchfab,
CC BY 4.0): bez kasku i butów, uproszczona, z nowymi butami i układem malowania.

## Prezentacja i obsługa zawodów

Każdy nowy bieg zaczyna prezentacja (ok. 13 s). Panie z numerami podchodzą na
pola swoich zawodników (według koloru kasku, więc w meczu co bieg inaczej)
i podnoszą tablice przodem do nich. Kierownik startu zaprasza zawodników pod
taśmę, a gdy stoją już wszyscy, panie schodzą na krzesła na murawie. **Enter**
albo przycisk na ekranie pomija prezentację, powtórka biegu ma tylko krótką
wersję. Na koniec kierownik rozkłada ręce na boki na znak, że zawodnicy są
ustawieni, przechodzi za nich, a po starcie schodzi na murawę. Wirażowi podnoszą
czerwone chorągiewki, gdy bieg zostaje przerwany. Kolejność i czasy zebrane są
w `js/obsluga.js`.

Sylwetki są w `modele/ludzie.bin` (na niskiej grafice `ludzie-lekki.bin`),
skóra, włosy i brwi w `modele/tekstury/ludzie-*.jpg`. Kombinezony, bluzy
i tablice maluje kod. Pliki wczytują się w tle: dopóki ich nie ma, bieg odbywa
się bez obsługi na torze. Osoby stojące dalej niż ok. 24 m rysowane są prościej.
Dłonie pań mają kształt chwytu i są przypięte do krawędzi tablicy: poza podaje
tylko położenie tablicy (`tx`, `ty`, `tz`) i wysokość chwytu (`uch`).

Ciała, ubrania i włosy pochodzą z MakeHuman i jego paczek społeczności
(m.in. włosy: culturalibre, sonntag78), wszystko na licencji CC0; twarze nie
przedstawiają prawdziwych osób.

## Gdy podgląd nie wczytuje modelu

Panel po lewej wypisuje kolejne etapy. Po ich odczytaniu wiadomo, gdzie jest problem:

    ✓ model: 49 867 trójkątów, 66 kości      siatka wczytana
    ✓ tekstury wczytane                       faktura i mapa normalnych
    ✓ mapa partii ciała: 68,2% atlasu         podział wyliczony z wag skórowania
    ✓ kevlar przemalowany w 180 ms            tekstura gotowa

Jeśli pierwszy wiersz ma krzyżyk i mówi o błędzie sieci albo CORS —
otwierasz plik prosto z dysku. Uruchom serwer:

    python3 -m http.server 8000

Jeśli pokrycie mapy jest bliskie zeru, daj znać: to znaczy, że rasteryzacja
atlasu nie zadziałała na Twojej przeglądarce i trzeba ją zrobić inaczej.

## Grafika i słabszy sprzęt

W menu jest wybór **Grafika: Auto / Niska / Średnia / Wysoka**, zapamiętywany
w przeglądarce. Tryb **Auto** przy pierwszym uruchomieniu zgaduje poziom z karty
graficznej, liczby rdzeni i pamięci, a w trakcie jazdy mierzy klatki: gdy gra
nie wyrabia, najpierw obniża rozdzielczość renderowania, potem poziom
szczegółów, a gdy jest zapas mocy — oddaje ostrość. Klawisz **F** pokazuje
licznik klatek, bieżący poziom i liczbę wywołań rysowania.

| | Niska | Średnia | Wysoka |
|---|---|---|---|
| wygładzanie krawędzi | — | — | tak |
| światło masztów | złożone do sondy, liczone w wierzchołkach | 4 lampy na piksel, połysk | 4 lampy na piksel, połysk |
| odbicia stadionu | na metalu | chrom, lakier, kaski, kevlar | chrom, lakier, kaski, kevlar |
| cienie | 4 rzuty sylwetki od masztów | mapa 1024 + 3 rzuty sylwetki | miękkie, mapa 2048, także zawodnika + 3 rzuty |
| motocykl i zawodnik | lżejsza siatka (ok. 1/3 trójkątów) | pełny model | pełny model |
| kibice (najwyżej) | 3400 | 6500 | 8800 |
| siatka nad bandą, kurz, snopy światła, rozmyte koła | — | tak | tak |

### Jak rusza się zawodnik

`js/animacja.js` nie odtwarza nagranych klipów, tylko miesza pozy odczytane
z nagrania prawdziwego biegu (czekanie, pod taśmą, start, prosta, wejście
w łuk, łuk, wyjście, meta) według tego, co robi maszyna. Każda część ciała
dochodzi do pozy przez sprężynę, stąd bezwładność. Tablica `pozy` na początku
pliku to liczby, które można śmiało zmieniać.

To wyłącznie obraz: fizyka, czasy i zachowanie rywali się nie zmieniają.
W łuku motocykl jest rysowany do 0,34 rad bardziej bokiem, niż liczy fizyka.

### Jak jeżdżą rywale

`js/ai.js` ma dwie warstwy:

- **technika** (50 razy na sekundę) prowadzi motocykl po wybranej ścieżce:
  pilnuje kierunku, kąta ślizgu i prędkości, a na wejściu w łuk wytraca jej
  nadmiar, rzucając maszynę bokiem;
- **taktyka** (10 razy na sekundę) wybiera jeden z sześciu sposobów przejechania
  łuku (`PLANY`: od krawężnika, przez ścięcie, po jazdę pod bandą). Patrzy, gdzie
  jest przyczepność, kto blokuje, za kim leci struga ziemi i kto siedzi na kole.
  Po każdym łuku ocenia tor od nowa, a kto słabiej go czyta, ten częściej się
  myli. W obrębie ścieżki koło schodzi jeszcze na najbliższą kępę ziemi.

Spod taśmy każdy trzyma swoje pole aż do pierwszego łuku. Co któryś łuk zdarza
się błąd, z rzadka upadek (ok. 2-3% przejazdów). Wszystkie liczby są w stałej `AI`
na początku pliku; najprostsze pokrętła to `tempo` (szybkość rywali), `nawyk`
(jak mocno trzymają się ulubionej ścieżki), `tor` (jak bardzo liczy się dla nich
przyczepność) i `bledy`. Ten sam kod, z tym samym krokiem fizyki, liczy biegi
symulowane w meczu.

### Umiejętności i forma w meczu

Siła zawodnika z tabeli klubu decyduje, jak blisko granicy jedzie w łuku. Do tego
dochodzi forma (`FORMA` w `js/gra.js`): dzień konia albo słabszy bieg losowany raz
na bieg. W symulowanych meczach najsilniejszy w biegu wygrywa ok. 40% biegów,
a najsłabszy ok. 15%.

Gracz jedzie zawodnikiem, którego wybrał (`umiejetnosciGracza`): siła daje
przyczepność, start pierwsze metry, ślizg to, ile wybacza motocykl, a czytanie
toru stratę na wyślizganej ścieżce. Rywale zostawiają sobie zapas, więc dobrą jazdą
wygra się każdym, ale najsłabszym trzeba pojechać niemal bezbłędnie.

### Start

Spacja (na telefonie przycisk SPRZ) jest na linii sprzęgłem i hamulcem. Bez jej
wciśnięcia nie działa nawet gaz, więc nie da się ruszyć. Trzymając ją, gracz
pulsuje gazem i ustawia obroty; puszczenie rusza motocykl i podrywa przednie
koło. Obroty w chwili puszczenia decydują o napędzie przez pierwszą sekundę:

| obroty | start |
|---|---|
| poniżej 3000 | motocykl zostaje na linii |
| 3000–8500 | „zgaśnięty”: im niżej, tym słabiej |
| 8500–10500 | dobry, lekko lepszy od przeciętnego |
| powyżej 10500 | „przepalone koło”: słabszy napęd |

To samo dotyczy treningu i ruszania po zatrzymaniu na torze. Kto najedzie oponą
na taśmę, zanim pójdzie w górę, przerywa bieg. Pod taśmą zawodnicy z dwóch
wewnętrznych pól patrzą w lewo, a z dwóch zewnętrznych w prawo.

### Jazda na jednym kole

Przytrzymane Q (na telefonie KOŁO) razem z gazem podnosi przednie koło. To popis,
nie przewaga: gaz oddaje nieco mocy, a motocykl skręca dużo słabiej. Koło wraca na
tor po puszczeniu Q, zamknięciu gazu, mocniejszym skręcie, w przechyle i przy
kontakcie. Po lądowaniu gra podaje przejechaną drogę i czas. Na linii startu Q
działa jak Spacja. Kąt i zachowanie są w `jazdaNaKole()` w `js/gra.js`.

### Kariera

Jeden zawodnik od szesnastoletniego juniora do mistrzostwa świata. Układ sezonu
jest wzorowany na polskiej lidze:

- **liga**: 8 drużyn w Ekstralidze i 1. Lidze, 5 w 2. Lidze; każdy z każdym u siebie
  i na wyjeździe z bonusem za dwumecz (sezon krótki: tylko raz), potem półfinały
  i finał, w Ekstralidze także play-down i baraż z wicemistrzem 1. Ligi;
- **turnieje**: młodzieżowe i indywidualne mistrzostwa Polski, eliminacje i cykl
  mistrzostw świata. 16 zawodników, 20 biegów, w dwóch głównych dwaj najlepsi od razu
  w finale, a miejsca 3–10 w barażach. Zostaje siedmiu najlepszych cyklu i dochodzi
  czterech z eliminacji;
- **zima**: zawodnicy się starzeją, juniorzy przechodzą do seniorów, kluby wymieniają
  składy, a gracz wybiera ofertę.

Gracz jedzie tylko w swoich biegach. Junior ma trzy w programie, o biegach 14 i 15
oraz o rezerwie taktycznej decyduje trener. Pozostałe biegi liczy szybki model
(`szybkiBieg`), dobrany tak, żeby niespodzianki zdarzały się równie często jak na torze.

Rozwijają przejechane biegi (najbardziej wygrane z mocniejszymi) i jedno zajęcie
w tygodniu. Im lepszy zawodnik i im starszy, tym wolniej. Na torze liczy się suma:
umiejętności, silnik i rama, minus zmęczenie i zużyty sprzęt. Wszystkie liczby są na
początku `js/kariera.js`.

Zapis jest w `localStorage` (klucz `zuzel3d.kariera`) po każdym biegu i decyzji.
W karierze biegu nie można powtórzyć.

### Rekordy

Gra zapamiętuje w przeglądarce (`localStorage`, klucz `zuzel3d.rekordy`) najlepsze
okrążenie gracza na każdym torze i najdłuższą jazdę na jednym kole. Rekord toru
widać w panelu czasów. Liczy się tylko okrążenie przejechane w całości i bez upadku.

### Stadiony

Szybki bieg i trening odbywają się na **torze głównym** (330 m, 15 m szerokości,
długie łagodne łuki). Jego bryła w `js/stadion-glowny.js` odwzorowuje ze zdjęć
prawdziwy obiekt, bez nazwy, napisów i cudzych reklam: niska niecka błękitnych
krzesełek odsunięta od bandy w łukach, budynek główny z okapem, brama parku
maszyn wycięta łukiem, białe zadaszenie i platforma z telebimem. Wymiary są
w stałej `GLOWNY`, a długość toru w `TOR_GLOWNY` (`js/gra.js`).

W meczu na wyjeździe gra stawia stadion klubowy z długością toru i barwami
gospodarza. Na żadnym nie ma siatki ani barierek nad bandami.

### Nawierzchnia

W meczu tor żyje (`Surface` i `TOR` w `js/gra.js`). Przed pierwszym biegiem i potem
co trzy biegi (`CO_ILE_ROWNANIE`) wyjeżdża równiarka i tor trzyma wszędzie tak samo.
Każdy przejazd zdziera ziemię ze ścieżki i odrzuca ją na zewnątrz, gdzie zbiera się
w kępach: to punkty przyczepności. Kolejny bieg zaczyna się na tym, co zostawił
poprzedni, także gdy był symulowany. Mapę przyczepności widać na planszy przed biegiem.

Barwy pochodzą z nagrania prawdziwego toru: szarobrązowy łupek, ciemniejszy tam,
gdzie leży luźny materiał, a popielaty na twardej, wyjeżdżonej ścieżce. Do tego
rysy po oponach, suchy pas przy białym krawężniku i linie sypane wapnem.
Maluje to `malujTor` w `js/gra.js`, a ziarno i kamyki dokłada shader.

### Jak działa światło

Gra zostaje przy Three.js r128 i **nie używa post-processingu**: każdy taki
przebieg to ponowne malowanie całego ekranu, najdroższe właśnie na słabych
kartach. Realizm siedzi w shaderach materiałów (`js/swiatlo.js`):

- **maszty** — skrócony model odbić GGX zamiast pełnego z three.js: połysk
  zależy od szorstkości, więc wilgotne i wyjeżdżone miejsca toru łapią blask
  lamp, a luźna ziemia zostaje matowa;
- **relief toru** — jedna próbka tekstury ziarna daje i barwę, i nachylenie;
- **odbicia** — mapa sześcienna stadionu liczona raz przy budowie sceny, potem
  jeden odczyt na piksel;
- **wypiekanie** — trybuny, bandy, dach i maszty (`js/stadion.js`) mają światło
  policzone raz i zapisane w wierzchołkach, razem z cieniem dachu;
- **kibice** — duszki z atlasu narysowanych postaci: dwa trójkąty na osobę;
- **tonacja** — krzywa filmowa i korekta barw wbudowane w shader materiału.

Nazwy firm na bandach są zmyślone; listę `REKLAMY` w `js/stadion.js` można
dowolnie zmienić.

Co zostało zrobione pod kątem starych komputerów:

- scena nie jest rysowana pod nieprzezroczystym menu i ekranami meczu, a na
  pauzie rysowana jest jedna klatka;
- nieruchome bryły motocykli, zawodnika z brył i stadionu są scalane w jedną
  siatkę na materiał — z ok. 360 wywołań rysowania zostaje ok. 100;
- tekstura toru ma wymiary będące potęgą dwójki (WebGL1 przeskalowywał ją przy
  każdym odświeżeniu), a jej malowanie to kilka operacji zamiast tysięcy;
- kamera cienia jedzie za zawodnikiem, więc mniejsza mapa daje ostrzejszy cień;
- HUD zapisuje do strony tylko zmienione wartości, a rozmycie pod panelami
  (kosztowne na słabych kartach) jest wyłączane na niższych poziomach.

Wygładzanie krawędzi zmienia się dopiero po odświeżeniu strony — to ustawienie
kontekstu WebGL.

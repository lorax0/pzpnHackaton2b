# Karta Meczowa Kibica: co zbudowaliśmy

Materiał pomocniczy na prezentację. Instrukcja uruchomienia i szczegóły techniczne są w [README](../README.md), pierwotna koncepcja w [plan.md](../plan.md).

## W jednym zdaniu

Darmowa aplikacja „drugiego ekranu”: kibic typuje mecz, gra w minigry i zbiera punkty, na stadionie dostaje mnożnik x1.5, a organizator i sponsorzy dostają kanał, który trzyma uwagę kibica przez całe 90 minut.

## Problem

- Na stadionie i przed TV kibic jest biernym widzem. Między akcjami sięga po telefon, ale nie po nic związanego z meczem.
- Klub, federacja i sponsorzy nie mają kontaktu z kibicem w trakcie meczu i nie wiedzą, kto był na stadionie.
- Typowanie u bukmachera to hazard. Potrzebna jest grywalizacja bez wpłat (model free-to-play).

## Dla kogo

| Kto | Co dostaje |
|---|---|
| Kibic na stadionie | Check-in z mnożnikiem x1.5, pytania tylko dla stadionu, swoje imię i awatar na telebimie, nagrody wydawane od razu po meczu |
| Kibic przed TV | Check-in kodem z transmisji (QR albo dźwiękiem), pokoje kanapowe z czatem, ligi ze znajomymi |
| Organizator (PZPN, klub) | Panel meczu, pytania na żywo, głosowania, klipy, rozliczenie jednym kliknięciem, własna marka aplikacji |
| Sponsor | Pytania sponsorowane, nagrody w sklepie, partner na telebimie i w klipach, stand AI (Orange) |

## Co działa (wszystko jest w kodzie i do pokazania na żywo)

### 1. Karta meczowa
- **Check-in na trzy sposoby:**
  - **stadion:** kod z biletu albo QR plus GPS (300 m od stadionu);
  - **TV:** rotujący kod QR w nakładce transmisji, zmieniany co 90 s;
  - **TV „bez rąk”:** znak dźwiękowy w transmisji, który telefon rozpoznaje mikrofonem.
- **Typy przed meczem:** zwycięzca, dokładny wynik i pierwszy strzelec.
- **Typy w trakcie meczu:**
  - flash „gol w ciągu 10 minut”;
  - w przerwie typ na wynik końcowy;
  - w 2. połowie głos na MVP.
- **Pytania specjalne na żywo:** organizator publikuje je w trakcie meczu, z limitem czasu. Mogą być tylko dla stadionu albo sponsorowane.
- **Ranking meczu w trzech wersjach:** ogólny, stadion i kanapa.
- **Typy offline:** przy słabym zasięgu typ trafia do kolejki z czasem oddania i jest uznany, jeśli dojdzie do serwera w ciągu 15 minut.

### 2. Minigry (trzymają kibica w aplikacji poza meczem)
- **„Kto to?”:** codzienny quiz, w którym zgadujesz piłkarza po podpowiedziach. Bonusy za serie 7, 14 i 30 dni.
- **Rzuty karne:** wybierasz róg, bramkarza losuje serwer.
- **Główki:** mecz 1 na 1 z botem (3 poziomy). Głową zawodnika jest pikselowy portret kibica.
- **Arena na standzie (2 graczy, jedno urządzenie):** dwóch kibiców skanuje QR z ekranu standu i gra w Główki swoimi pełnymi, wygenerowanymi sylwetkami.
  - Każda postać ma budowę ciała, kolor skóry i włosów ze skanu, strój (domowy lub wyjazdowy) z nazwiskiem i numerem, szalik, czapkę, barwy na twarzy i portret.
  - Gdy obaj grają w tym samym stroju, prawy dostaje komplet wyjazdowy.
  - Sterowanie: dotyk na dwóch połowach ekranu (każdy palec osobno), klawiatura (WASD + S / strzałki + Enter) albo dwa pady.
  - Wolne miejsce stand może zająć gościem.
  - Wynik i XP (40 / 20 / 10, maks. 3 nagradzane mecze dziennie) trafiają do aplikacji obu graczy. Rewanż przenosi telefony na nowy kod automatycznie.
- **PvP z innym kibicem:**
  - pojedynek w rzutach karnych;
  - pojedynek wiedzy o reprezentacji (te same pytania w tej samej chwili, punkty za szybkość).
  - Jeśli w 10 s nikt się nie znajdzie, gra się z botem.

### 3. Paszport Kibica
- Statystyki i percentyle, np. „lepiej typujesz niż X% kibiców”, oraz seria trafionych typów.
- **20 odznak**, m.in. Debiut, Wyjazdowicz, Nocny Marek, Snajper, Jasnowidz, Na podium, Profesor futbolu, Legenda Trybun.
- **Pamiątkowe karty meczowe** z każdego meczu: wynik, punkty, sektor.
- **Awatar** w barwach kadry i **pikselowy portret** z kamery.
  - Zdjęcie zamieniamy na piksele w telefonie, więc na serwer nigdy nie trafia prawdziwe zdjęcie twarzy.

### 4. Treści do udostępniania (darmowy zasięg w social media)
- **„12. Zawodnik”:** pionowy klip 9:16 z cieszynką kibica i jego miejscem w rankingu, gotowy na TikToka i Reels.
- **„Wklej się w akcję”:**
  - organizator wgrywa cieszynkę zawodnika i zaznacza jego twarz na kilku klatkach;
  - kibic widzi w tym miejscu swój portret i nagrywa klip.

### 5. Społeczność
- **Ligi prywatne** ze znajomymi: kod, link albo QR.
- **Pokoje kanapowe:** wspólne oglądanie meczu z czatem na żywo, reakcjami i punktami znajomych obok siebie.
- **Głosowania kibiców:** piosenka po golu, gol miesiąca, oprawa.
  - Zwycięska piosenka naprawdę pojawia się na telebimie po golu.

### 6. Nagrody (model free-to-play)
- Dwie waluty:
  - **XP** budują ranking i nigdy nie maleją;
  - **Zety** wydaje się w sklepie nagród, osobno dla stadionu i dla kanapy.
- **Nagrody za podium meczu** przyznawane automatycznie przy rozliczeniu:
  - stadion: bilet VIP, szalik, hot-dog;
  - kanapa: koszulka −50%, jedzenie, kawa.
- Udział jest darmowy, a nagrody są rzeczowe, więc nie jest to hazard.

### 7. Ekrany stadionowe i transmisja
- **Telebim:**
  - wynik i podium z awatarami;
  - TOP 10 trybun;
  - belka z pytaniem na żywo;
  - po golu animacja „GOOOL!” ze skaczącymi liderami trybun.
- **Nakładka TV:** wynik, kod check-inu z odliczaniem i znak dźwiękowy.
- **Stand AI (Orange):** kibic paruje telefon kodem QR, stand „skanuje” sylwetkę i robi portret kamerą, a kibic dostaje awatar i +300 XP.
- **Arena na standzie** (`/stand/arena`): Główki dla dwóch osób na ekranie standu, opisane w punkcie 2.

### 8. Panel organizatora
- **Mecz:** przebieg (gwizdki, gole, przerwa), rozliczenie meczu i kody check-inu.
- **Pytania na żywo** z gotowymi szablonami.
- **Głosowania kibiców.**
- **Edytor klipów** z zaznaczaniem twarzy klatka po klatce.
- **White-label:** nazwa, logo, kolory, hashtag i sponsor, zmieniane z panelu dla całej aplikacji na żywo. Są gotowe presety: kadra, żużel, siatkówka, koszykówka. Ta sama aplikacja obsłuży każdy klub i każdą dyscyplinę.

### 9. Działanie na telefonie
- **PWA:** instaluje się z przeglądarki na ekranie głównym, bez sklepu z aplikacjami, i otwiera się bez zasięgu.
- **Lekka:** odpytuje tylko o zmiany, a czat pobiera tylko nowe wiadomości.
- **Jasny, „biznesowy” interfejs** (Tailwind CSS):
  - ikony zamiast emoji;
  - duże przyciski;
  - dolny pasek nawigacji jak w natywnej aplikacji.

## Film instruktażowy: stand AI Orange

[`docs/media/stand-orange-instrukcja.mp4`](media/stand-orange-instrukcja.mp4) (1:41, 1920×1080, z dźwiękiem). Ujęcia aplikacji i standu są nagrane z działającej aplikacji, nie są makietami.

1. **Skan na standzie:** kibic skanuje kod QR ze standu w aplikacji, potwierdza zgody (skan sylwetki i pikselowy portret) i daje się skanować przez ok. 10 s.
2. **Twoja sylwetka:** stand generuje postać na swoim ekranie i w aplikacji (+300 XP). Kibic dopasowuje ją w szatni: strój, szalik, czapka, barwy, nazwisko i numer.
3. **Akcja i gry:**
   - **3a:** Twoja postać w materiałach klubu („Wklej się w akcję”, klip „12. Zawodnik”) oraz interaktywna droga z drużyną (tunel, hymn, cieszynka). Droga z drużyną jest w filmie oznaczona jako wizualizacja koncepcji, bo nie ma jej jeszcze w aplikacji.
   - **3b:** zeskanowany awatar w minigrach (Główki) i w rankingu.

Twarz kibica w filmie jest rysowana, a cieszynka zawodnika jest animacją, nie nagraniem z meczu.

## Czym się wyróżniamy (do podkreślenia na scenie)

1. **Check-in z kanapy dźwiękiem.**
   - Nakładka TV nadaje kod tonami 14,5–18,75 kHz, dla większości ludzi niesłyszalnymi.
   - Telefon rozpoznaje transmisję w ok. 3 s; całość napisaliśmy sami (`frontend/src/lib/audioCode.ts`).
   - Dzięki temu wiemy, kto ogląda mecz, nawet gdy nie jest na stadionie.
2. **Prywatność portretu.** Zdjęcie twarzy nigdy nie opuszcza telefonu; serwer przyjmuje tylko pikselowy obrazek.
3. **Stadion naprawdę się opłaca:** mnożnik x1.5, pytania tylko dla stadionu, nagrody na miejscu i imię na telebimie. To bodziec do kupowania biletów.
4. **Działa przy przeciążonej sieci na stadionie:** typy offline i PWA.
5. **Odporność na oszustwa.** Wszystkie wyniki liczy serwer:
   - bramkarza i odpowiedzi bota losuje serwer;
   - czas odpowiedzi w quizie PvP mierzy serwer;
   - mecz w Główki musi trwać co najmniej 57 s;
   - kod TV jest podpisany HMAC i ważny 90 s;
   - podwójne wypłaty blokują unikalne indeksy i blokady w bazie.
6. **White-label:** jeden produkt dla PZPN, Ekstraklasy, żużla czy siatkówki, zmieniany kilkoma kliknięciami.

## Liczby

| | |
|---|---|
| Funkcje dowiezione w commitach | 22 |
| Kod backendu (C#, bez migracji) | ~6 200 linii |
| Kod frontendu (TypeScript / React) | ~8 400 linii |
| Endpointy API | 94 |
| Migracje bazy | 19 |
| Odznaki | 20 |
| Test obciążenia (laptop, 50 równoległych klientów) | ~120 zapytań/s, mediana 28 ms, p95 73 ms, 0 błędów |

Jeden kibic na karcie meczowej wysyła ok. 0,3 zapytania/s, więc jeden laptop obsłuży kilkaset osób naraz.

## Technologia

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, PWA (service worker).
  - W samej przeglądarce działają też: canvas i MediaRecorder do klipów, Web Audio do znaku dźwiękowego oraz kamera do portretu.
- **Backend:** .NET 10 Minimal API, EF Core, PostgreSQL.
  - Kod jest podzielony na foldery: Models / Dtos / Services / Endpoints / Infrastructure / Data / Extensions.
- **Pliki** (portrety, klipy) trzymamy w SeaweedFS z API zgodnym z S3, więc można przejść na AWS S3 samą konfiguracją.
- **Wdrożenie:** `docker compose --profile lan up -d --build` uruchamia aplikację, bazę, magazyn plików i Caddy z HTTPS. Telefony w sieci wchodzą na `https://<IP>:8443`.

## Scenariusz demo (ok. 7 minut)

1. **Logowanie samym nickiem** na telefonie (bez hasła, bez danych osobowych).
2. **Panel** (`/admin`) → mecz Polska–Holandia → „Dodaj kibiców demo”, żeby rankingi i telebim były pełne.
3. **Check-in:**
   - telefon skanuje QR stadionu, punkty x1.5;
   - drugi telefon „rozpoznaje transmisję” dźwiękiem z nakładki TV (`/tv/2`).
4. **Typy przed meczem** i **pokój kanapowy** ze znajomym.
5. **Stand AI** (`/stand`) na drugim ekranie: skan QR, portret i awatar w Paszporcie.
   - Potem **Arena** (`/stand/arena`): dwa telefony skanują QR i dwie osoby grają swoimi sylwetkami na jednym ekranie.
6. **Panel:** „Pierwszy gwizdek”.
   - Na telefonach pojawia się flash typ.
   - Publikujemy **pytanie sponsorowane** i widać je na telebimie.
7. **Panel:** dodajemy gola. Na **telebimie** (`/telebim/2`) leci animacja „GOOOL!” z liderami trybun i piosenką wybraną przez kibiców.
8. Przerwa (typ na wynik końcowy), 2. połowa (głos na MVP), koniec, **rozlicz mecz**.
   - Punkty i nagrody za podium pojawiają się od razu.
9. **Paszport:** odznaki, pamiątkowa karta meczu, klip „12. Zawodnik” do udostępnienia.
10. **Na koniec:** PvP z botem w pojedynku wiedzy. Potem white-label: zmiana marki w panelu na „Klub żużlowy”, a cała aplikacja przemalowuje się na żywo.

## Co jest symulowane (warto powiedzieć uczciwie)

- **Dane meczowe:**
  - gole i gwizdki wprowadza organizator w panelu;
  - docelowo przyjdą z API dostawcy danych (Opta, Sportradar).
- **Skan 3D na standzie:**
  - kontrakt API (sesja, parowanie, wynik) jest gotowy, a portret z kamery działa naprawdę;
  - same wymiary sylwetki są losowane, a awatar jest rysowany w SVG zamiast z modelu 3D.
- **Logowanie:**
  - działa samym nickiem;
  - docelowo konto PZPN, SSO albo numer biletu.
- **Odświeżanie danych:**
  - aplikacja co chwilę pyta serwer o zmiany (polling);
  - docelowo serwer sam wypycha zmiany przez WebSockets (SignalR) przy dziesiątkach tysięcy kibiców.

## Co dalej (roadmapa)

1. Integracja z dostawcą danych meczowych i systemem biletowym (check-in z numeru biletu, sektor automatycznie).
2. Powiadomienia push (np. „za 5 min flash typ”, „wygrałeś nagrodę”).
3. Panel sponsora: statystyki zasięgu pytań sponsorowanych i odbioru nagród.
4. Wypychanie zmian przez SignalR i skalowanie poziome na mecze z kompletem widzów (58 tys. na PGE Narodowym).
5. Prawdziwy model 3D z kamery standu Orange.

## Możliwe pytania jury

- **Czy to hazard?** Nie. Udział jest darmowy, nie ma wpłat, a nagrody są rzeczowe, od sponsorów.
- **Co ze słabym zasięgiem na stadionie?** Typy działają offline z kolejką i znacznikiem czasu, aplikacja jest lekka i otwiera się bez sieci.
- **Jak zarabia?** Na sponsorach: pytania sponsorowane, nagrody w sklepie, partner na telebimie i w klipach, stand. Do tego licencja white-label dla klubów i lig.
- **Co z RODO?** Logowanie samym nickiem i portret wyłącznie pikselowy. Prawdziwe zdjęcie nie opuszcza telefonu, a portret można usunąć.
- **Czy da się oszukać?** Wyniki liczy serwer, kody TV wygasają po 90 s, check-in na stadionie wymaga kodu i GPS, a punkty są chronione blokadami w bazie.

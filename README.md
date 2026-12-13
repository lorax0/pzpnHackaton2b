# Karta Meczowa Kibica

Aplikacja do grywalizacji kibiców na stadionie i przed TV. Kibic typuje mecz, zbiera XP (ranking) i Zety (waluta do wydania), gra w minigry i ma swój Paszport Kibica z awatarem ze standu AI.
Koncepcja: [plan.md](plan.md). Podsumowanie na prezentację: [docs/PREZENTACJA.md](docs/PREZENTACJA.md). Stack: React (Vite + TS) · .NET 10 Minimal API · PostgreSQL.

## Co jest w środku

- **Karta meczowa**: typowanie wyniku, check-in na stadionie (punkty x1.5), pytania specjalne i sponsorowane na żywo.
- **Minigry**: „Kto to?”, rzuty karne, Główki (1 na 1 z botem), Arena na standzie (Główki dla 2 osób pełnymi sylwetkami), PvP: pojedynek wiedzy i karne.
- **Paszport Kibica**: pikselowy portret z kamery, odznaki, klip „12. Zawodnik” i „Wklej się w akcję” (portret na twarzy zawodnika w klipie od organizatora).
- **Społeczność**: ranking, ligi prywatne ze znajomymi, nagrody za Zety.
- **Ekrany**: telebim, nakładka TV, stand AI, panel admina. Aplikacja jest PWA.

## Uruchomienie

```bash
git clone git@github.com:lorax0/pzpnHackaton2b.git && cd pzpnHackaton2b
docker compose up -d                                  # Postgres (localhost:5433) + SeaweedFS/S3 (localhost:8333)
dotnet run --project backend/Kibic.Api                # API na http://localhost:5197 (migracje + seed same w Development)
cd frontend && npm install && npm run dev             # http://localhost:5173, /api proxowane do backendu
```

- OpenAPI: http://localhost:5197/openapi/v1.json
- Klucz admina (panel, nakładka TV, stand): `kibic-admin` (`Admin:Key` w `appsettings.json`)
- Reset bazy: `docker compose down -v && docker compose up -d`

## Wersja w sieci lokalnej (wielu użytkowników)

```bash
cp .env.example .env                                  # wpisz LAN_HOST = IP komputera w sieci (ip -4 addr)
docker compose --profile lan up -d --build            # API+frontend, SeaweedFS, Caddy (HTTPS)
```

- Telefony wchodzą na **`https://<IP>:8443`**. Przy pierwszym wejściu trzeba zaakceptować ostrzeżenie o certyfikacie: Caddy wystawia go z lokalnego CA. HTTPS jest potrzebny do kamery (pikselowy portret) i GPS.
- Bez HTTPS działa też `http://<IP>:8090`, ale wtedy bez kamery i GPS.
- Panel, nakładkę TV, telebim i stand **otwieraj też przez IP**, nie `localhost`. Kody QR zawierają adres, z którego otwarto stronę.
- Zmiana klucza admina: `ADMIN_KEY=tajne docker compose --profile lan up -d`.
- Po zmianach w kodzie: to samo polecenie z `--build`.
- Logi: `docker compose logs -f app`. Zatrzymanie: `docker compose --profile lan down`; dane zostają w wolumenie `pgdata`.
- **Wydajność:** test na laptopie, 50 równoległych klientów, dało ok. 120 zapytań/s, medianę 28 ms i p95 73 ms, bez błędów. Kibic na karcie meczowej wysyła ok. 0,3 zapytania/s, więc to wystarcza na kilkaset osób naraz.

## Marka aplikacji (white-label)

- Panel → **🎨 Marka aplikacji**: nazwa, logo (emoji), kolor główny i akcent, hashtag i opcjonalny sponsor. Jest podgląd na żywo i gotowe presety: kadra, klub żużlowy, siatkówka, koszykówka.
- Zmiana obejmuje całą aplikację:
  - kolory (zmienne CSS), nagłówek, ekran logowania i tytuł karty;
  - telebim, łącznie z „partner: …”;
  - stand AI i banery pytań;
  - znak wodny i plansza końcowa klipów „12. Zawodnik” i „Wklej się w akcję”.
- Front trzyma markę w `localStorage`, więc po starcie nie widać mignięcia domyślnych kolorów i działa to też offline (PWA). Z serwera (`GET /api/branding`) odświeża ją co minutę.
- Jedna instancja obsługuje jeden klub, ligę albo kadrę; kolejny klub to kolejne wdrożenie z własną marką.

## Znak dźwiękowy transmisji (check-in z kanapy bez QR)

- **Nakładka TV** (`/tv/:id`) ma przycisk „🔇 Włącz znak dźwiękowy”. Po włączeniu nadaje rotujący kod TV tonami w paśmie 14,5–18,75 kHz, dla większości dorosłych niesłyszalnym lub ledwo słyszalnym.
- **Kibic** w panelu check-inu klika „🎧 Oglądam w TV — rozpoznaj transmisję”. Telefon słucha mikrofonem (wymaga HTTPS i zgody) i melduje go sam, zwykle w ok. 3 s.
- Kodowanie (`frontend/src/lib/audioCode.ts`):
  - ramka to ton START i 9 symboli MFSK (16 tonów, 4 bity na symbol, 100 ms + 70 ms przerwy);
  - 8 symboli niesie 30 bitów kodu, 9. symbol to ważona suma kontrolna;
  - ramka powtarza się co ok. 2,4 s.
- Odbiornik:
  - FFT 1024 próbek co 12 ms, wymagany próg nad szumem i nad drugim tonem;
  - odszumianie krótkich zakłóceń i maszyna stanów składająca ramkę;
  - przetwarzanie mikrofonu (echo, AGC, odszumianie) jest wyłączone.
- Testy:
  - offline (synteza → analiza okienkowa → dekoder) przy 44,1 i 48 kHz oraz z szumem;
  - suma kontrolna wyłapała 100% pojedynczych przekłamań;
  - end-to-end w Chrome z plikiem WAV jako mikrofonem: check-in w 3 s, a obcy kod serwer odrzuca.
- Nagranie dźwięku daje tyle samo co zdjęcie QR, bo kod i tak traci ważność po 90 s.

## Nagrody meczu (od razu po meczu)

- Przy **rozliczeniu meczu** podium Ligi Stadionowej i podium Ligi Kanapowej (po 3 miejsca) dostaje nagrody z kodem vouchera:
  - Stadion: 🎟️ bilet VIP, 🧣 szalik, 🌭 hot-dog z napojem;
  - Kanapa: 👕 koszulka −50%, 🍕 dostawa jedzenia, ☕ kawa.
- Nagrodę może dostać tylko kibic zameldowany na mecz (stadion albo kod TV), z punktami > 0. Przy remisie wygrywa wcześniejszy check-in; tak samo sortuje ranking meczu.
- Zwycięzca widzi gratulacje i kod na karcie meczu oraz w Sklepie → 🎁 Moje. Lista zwycięzców jest publiczna, a na telebimie przy nicku pojawia się ikona nagrody.
- Tabela nagród: `ScoringRules.MatchPrizes`. Odznaka 🥇 „Na podium”.

## Pokoje kanapowe (wspólne oglądanie)

- Na karcie meczu, w sekcji **🛋️ Pokój kanapowy**, kibic zakłada pokój i zaprasza znajomych linkiem `/pokoj/<KOD>` (Web Share API albo schowek).
- Pokój mieści do 12 osób; kibic może być w maks. 3 pokojach na mecz. Członkowie są posortowani według punktów z karty tego meczu.
- **Czat na żywo** pobiera tylko nowe wiadomości (`?after=<id>`), więc przesyła mało danych i działa przy słabym zasięgu.
  - Reakcje jednym kliknięciem: ⚽🔥😱👏🇵🇱🤦.
  - Limit tempa: jedna wiadomość na 0,8 s.
  - Wulgaryzmy są maskowane, bo aplikacja jest też dla rodzin.
- Gdy założyciel wyjdzie, pokój przejmuje najdłużej obecny członek. Pusty pokój znika.

## Głosowania kibiców

- **Admin** (panel → „🗳️ Głosowania kibiców”) publikuje głosowanie: 2–6 opcji, czas od 1 godziny do 30 dni. Gotowce: piosenka po golu, gol miesiąca, oprawa meczu.
- **Kibic** głosuje na stronie głównej i dostaje +20 XP. Na jedno głosowanie przypada jeden głos, pilnowany unikalnym indeksem, także przy równoległych żądaniach.
- Wyniki widać dopiero po oddaniu głosu albo po zamknięciu głosowania, żeby nie sugerować wyboru.
- **Realny wpływ na stadion:** lider najnowszego głosowania „Piosenka po golu” pojawia się na telebimie w animacji gola jako „🎵 … · wybór kibiców”.
- Odznaka 🗳️ „Głos trybun” za 3 głosy.

## Pytania specjalne i sponsorowane

- **Admin** (sekcja „❓ Pytania specjalne” w panelu meczu) publikuje pytanie:
  - 2–4 odpowiedzi, czas 1–30 min, 10–500 pkt;
  - odbiorcy: wszyscy zameldowani albo **tylko stadion**;
  - opcjonalny **sponsor** („Pytanie sponsoruje …”);
  - jest 5 gotowców, np. „Kto wygra konkurs strzałów w przerwie?”.
- **Kibic** odpowiada w karcie meczu. Musi być zameldowany, a na pytania stadionowe tylko z check-inem na stadionie. Jedna odpowiedź na pytanie, pilnowana unikalnym indeksem. Po oddaniu głosu widzi, jak głosowali inni (%).
- **Rozstrzygnięcie** (admin zaznacza poprawną odpowiedź) od razu przyznaje punkty, x1.5 na stadionie. Blokada wiersza wyklucza podwójną wypłatę.
- **Telebim** pokazuje belkę z otwartym pytaniem, sponsorem i odliczaniem, a przez 3 minuty po zamknięciu wyniki głosowania. **Nakładka TV** pokazuje tylko pytania dla wszystkich.
- Odznaka ❓ „Ekspert trybun” za 3 trafne odpowiedzi.

## Telebim 2.0: cieszynka po golu

- `/telebim/:id` sprawdza mecz co 5 s. Kiedy w panelu admina pojawi się nowy gol, na ~12 s wyświetla się nakładka:
  - „GOOOL!” w barwach drużyny, strzelec, minuta i wynik;
  - skaczący TOP 5 kibiców z rankingu stadionowego (awatary z pikselowymi portretami) i konfetti.
- Gole widoczne przy pierwszym załadowaniu ekranu nie uruchamiają nakładki.

## PWA (instalacja i słaby zasięg)

- Manifest, ikony (w tym maskable) i `apple-touch-icon`. Na Androidzie i w Chrome pojawia się przycisk „Zainstaluj”, na iPhonie instrukcja „Udostępnij → Do ekranu początkowego”.
- Service worker (`public/sw.js`, działa tylko w buildzie produkcyjnym):
  - pliki z `/assets/*` są serwowane najpierw z cache;
  - HTML najpierw z sieci (limit 4 s), potem z cache, więc aplikacja otwiera się bez zasięgu;
  - `/api/*` nigdy nie trafia do cache.
- Bez sieci kibic zostaje zalogowany (ostatni profil jest w localStorage), a typy trafiają do kolejki offline.
- Instalacja PWA wymaga HTTPS, czyli w sieci lokalnej adresu `https://<IP>:8443`.

## Ligi prywatne

- Ranking → „Ligi prywatne”: tu zakładasz ligę (3–40 znaków) albo dołączasz 6-znakowym kodem.
- Zaprosić można kodem, linkiem `/liga/dolacz/KOD` (Web Share albo schowek) lub kodem QR. Link przetrwa logowanie nowego kibica.
- Ranking ligi: ogólny (XP), stadionowy albo kanapowy, za cały sezon albo jeden mecz. Widać też członków z 0 pkt.
- Limity: 50 osób w lidze, 20 lig na kibica. Liga jest niewidoczna dla osób spoza niej (404).
- Gdy właściciel odchodzi, ligę przejmuje najstarszy stażem członek. Pusta liga jest usuwana.

## 12. Zawodnik (klip 9:16)

- Wejście: Mój awatar → „12. Zawodnik” (`/klip`). Przeglądarka nagrywa 10-sekundowy klip 720×1280 przez canvas i MediaRecorder: gol z ostatniego meczu, potem kibic z pikselowym portretem i szalikiem, konfetti i miejsce w rankingu meczu.
- Format: MP4 (H.264), gdy przeglądarka go obsługuje, w przeciwnym razie WebM. Doping tłumu jest syntezowany przez WebAudio.
- Udostępnianie przez Web Share API (TikTok, Reels) albo pobranie pliku. Pierwszy klip daje +50 XP i odznakę 🎬.

## Pojedynek wiedzy (PvP quiz o kadrze)

- Zakładka **Gry → PvP → 🎓 Wiedza**: 5 pytań o reprezentację Polski. Obaj gracze dostają te same pytania, w tej samej kolejności i w tej samej chwili.
- Punkty: poprawna odpowiedź to 50 pkt plus do 50 pkt za szybkość. Czas mierzy serwer, a klient wyrównuje różnicę zegarów polem `serverNow`.
- Na pytanie jest 12 s. Po odpowiedzi obu graczy (lub po upływie czasu) przez 3,5 s widać poprawną odpowiedź i wybory obu stron.
- Dobieranie par działa jak w karnych PvP: jedna kolejka pod `pg_advisory_xact_lock`, a po 10 s można zagrać z botem „Profesor-Bot 🤖”.
  - Bot trafia w ok. 65% pytań i odpowiada po 2,5–9 s.
  - Jego odpowiedź jest zapisana z góry, ale widać ją dopiero o czasie.
- Poprawna odpowiedź nie trafia do klienta przed rozliczeniem rundy. Stan „dogania” czas przy każdym odczycie, pod blokadą wiersza, więc nie są potrzebne timery w tle.
- Nagrody: wygrana 40 XP, remis 20 XP, porażka 10 XP; nagradzanych jest do 5 pojedynków dziennie. Odznaka 🎓 „Profesor futbolu” za 3 wygrane.
- Bank pytań: `backend/Kibic.Api/Services/QuizDuelBank.cs`. Są w nim tylko fakty historyczne, bez „obecnego selekcjonera” itp.

## Główki (gra 1 na 1 z botem)

- Zakładka **Gry → 🗣️ Główki**: 60-sekundowy mecz zawodników z dużymi głowami, widok z boku. Głową kibica jest jego pikselowy portret.
- Sterowanie: na komputerze strzałki i spacja; na telefonie przyciski dotykowe. W poziomie gra zajmuje cały ekran.
- Silnik: `frontend/src/lib/headball.ts`, stały krok fizyki 1/60 s.
  - Główki kierują piłkę w stronę, w którą patrzy zawodnik.
  - Opadający zawodnik nie „wystrzeliwuje” piłki.
  - Trzy poziomy bota (szybkość, czas reakcji, skoki) dostrojono w symulacjach bot kontra bot.
- Serwer nie ufa wynikowi bez kontroli:
  - mecz musi trwać co najmniej 57 s od `POST /api/headball/matches`;
  - wynik ma limit 25 goli;
  - każdy mecz da się zapisać tylko raz;
  - dzienny limit to 100 XP, a blokada wiersza kibica chroni go przy równoległych zapisach.
- Punkty: wygrana 15/30/50 XP (łatwy/średni/trudny), remis 10 XP, porażka 5 XP. Odznaka 🗣️ „Główkarz” za wygraną na poziomie trudnym.

## Wklej się w akcję (klipy od organizatora)

- **Admin** (`/admin/klipy`) wgrywa cieszynkę albo akcję bramkową: MP4, MOV lub WebM, do 20 s i 25 MB.
  - GIF jest zamieniany na wideo w przeglądarce admina (ImageDecoder + MediaRecorder).
  - Serwer rozpoznaje format po sygnaturze pliku.
- **Edytor twarzy:** klikasz w twarz zawodnika na kilku klatkach i ustawiasz rozmiar oraz obrót. Ruch pomiędzy klatkami jest interpolowany liniowo, a klatka „🙈” chowa twarz, gdy zawodnik wychodzi z kadru. Podgląd na żywo pokazuje zastępczą twarz.
- **Kibic** (12. Zawodnik → „Wklej się w akcję”) wybiera klip i widzi swój pikselowy portret na twarzy zawodnika. Nagrywa wynik z oryginalnym dźwiękiem i może go udostępnić albo pobrać.
- Wideo jest serwowane z SeaweedFS z obsługą `Range` (odpowiedzi 206 i 416), więc przewijanie działa i Safari je odtwarza.
- Przy materiałach z meczów kadry trzeba mieć prawa do nagrań.

## Pikselowy portret (skan twarzy)

- **W aplikacji** (Paszport → Mój awatar → „Zeskanuj twarz”): przednia kamera, podgląd pikseli na żywo, 4 style: Kolor (216 barw), Retro (rozszerzona paleta PICO-8), Biało-czerwony, Game Boy, oraz suwak szczegółowości od 32×32 do 128×128 (domyślnie 96×96) z ditheringiem Bayera.
- **Na standzie** (`/stand`): jeśli komputer standu ma kamerkę, podczas skanu sylwetki robi też portret sparowanemu kibicowi. Bez kamery zostaje animowana sylwetka.
- **Prywatność:** zdjęcie zamieniamy w piksele w przeglądarce. Na serwer trafia tylko pikselowy PNG z ograniczoną paletą (384 px), nigdy oryginalne zdjęcie twarzy. Serwer przyjmuje wyłącznie kwadratowe PNG do 256 KB. Portret można usunąć.
- **Gdzie widać portret:** na głowie awatara, w rankingach, na podium telebimu i w paszporcie.
- **Magazyn:** [SeaweedFS](https://github.com/seaweedfs/seaweedfs) z API zgodnym z S3, ok. 70 MB RAM i limitem 256 MB. MinIO odpadło, bo nie publikuje już obrazów Dockera. Backend używa zwykłego `AWSSDK.S3`, więc można go podpiąć pod MinIO, RustFS, Garage albo AWS, zmieniając tylko `Storage:*` w konfiguracji.
- Pliki: `faces/{userId}/{losowy}.png`. Adres `/api/users/{id}/photo?v=…` jest cache'owany na stałe, a każda zmiana portretu daje nowy adres.

## Ekrany

| URL | Dla kogo | Co robi |
|---|---|---|
| `/` | kibic | lista meczów, logowanie samym nickiem |
| `/mecz/:id` | kibic | karta meczowa: check-in, typy, flash typy, MVP, ranking meczu |
| `/gry` | kibic | quiz „Kto to?” (codzienny), rzuty karne (trening) i pojedynki PvP |
| `/ranking` | kibic | ranking sezonu: Ogólny / Stadion / Kanapa |
| `/sklep` | kibic | nagrody za Zety (stadion / kanapa), kody voucherów |
| `/profil`, `/awatar` | kibic | Paszport Kibica: statystyki, percentyle, odznaki, pamiątki, awatar |
| `/admin` | organizator | mecze, przebieg (gwizdki, gole), rozliczenie, kibice demo |
| `/tv/:id` | transmisja | nakładka TV z rotującym kodem QR (90 s) do check-inu „kanapowego” |
| `/telebim/:id` | stadion | wynik, podium z awatarami (cieszynka), TOP 10 Ligi Stadionowej |
| `/stand` | stand AI Orange | parowanie QR → symulacja skanu sylwetki → awatar (+300 XP) |
| `/stand/arena` | stand AI Orange | Główki dla 2 osób na jednym ekranie: QR → dwa telefony dołączają (`/arena/:kod`) → mecz 60 s pełnymi sylwetkami → XP dla obu |

## Scenariusz demo

1. `/admin` → mecz Polska–Holandia → **Dodaj kibiców demo**.
2. Na telefonie: zaloguj się, wejdź w mecz, zamelduj się (kod `STAD-…` z panelu albo QR), wytypuj.
3. `/stand` na drugim ekranie → zeskanuj QR telefonem → awatar w Paszporcie. Potem `/stand/arena` → dwa telefony skanują QR → mecz we dwóch (A/D/W/S i strzałki + Enter albo dotyk).
4. Pojedynek PvP: dwa telefony → `/gry` → PvP → „Szukaj przeciwnika” (albo bot po 10 s).
5. W panelu: **Pierwszy gwizdek** → na telefonie flash typ „gol w 10 min” → dodaj gola → **Przerwa** (typ na wynik końcowy) → **2. połowa** (głos na MVP) → **Koniec** → **Rozlicz mecz**.
6. `/telebim/2` – podium z awatarami; Paszport – punkty, odznaki, pamiątka; `/sklep` – wydaj Zety.

## Zasady punktacji (kanapa / stadion x1.5)

| Aktywność | Punkty |
|---|---|
| Check-in (TV / stadion) | 50 / 150 |
| Zwycięzca 1X2 | 50 |
| Dokładny wynik | 150 |
| Pierwszy strzelec | 100 |
| Wynik końcowy typowany w przerwie | 80 |
| Głos na MVP (gwarantowane) | 30 |
| Flash „gol w 10 min” (max 3 / mecz) | 60 |
| Quiz „Kto to?” (po 1./2./3./4. podpowiedzi) | 100 / 70 / 40 / 20 |
| Rzuty karne (gol) | 10, max 100 dziennie |
| Pojedynek PvP: wygrana / remis / porażka | 50 / 20 / 10 (5 nagradzanych dziennie) |
| Skan na standzie AI (jednorazowo) | 300 |
| Głos w głosowaniu kibiców | 20 |
| Seria quizu 7 / 14 / 30 dni | +100 / +200 / +500 |

XP nigdy nie maleje. Zety wydaje się w sklepie, a XP i miejsce w rankingu zostają.

Zabezpieczenia:
- **Typy offline:** czas oddania typu z telefonu jest akceptowany, jeśli typ dojdzie najpóźniej 15 minut później. Okno typowania odtwarzane jest z timestampów meczu.
- **Kod TV:** HMAC zmieniany co 90 s. Ten sam kod jest nadawany dźwiękiem (patrz „Znak dźwiękowy transmisji”).
- **Geofencing:** check-in GPS działa w promieniu 300 m od stadionu.
- **Quiz:** podpowiedzi odsłania serwer, a na każdą jest 15 s.
- **Rzuty karne:** bramkarza losuje serwer.
- **Pojedynek PvP:** ruch rywala jest ukryty do rozliczenia rundy. Jednoczesne ruchy obu graczy są serializowane blokadą wiersza (`SELECT … FOR UPDATE`), a brak ruchu w 15 s oznacza ruch losowy.

## Struktura backendu (`backend/Kibic.Api`)

| Folder | Co tam jest |
|---|---|
| `Models/` | Encje EF Core |
| `Dtos/` | Rekordy request/response wystawiane przez API |
| `Services/` | Logika biznesowa (interfejs + implementacja), `ScoringRules` = tabela punktów |
| `Endpoints/` | Grupy endpointów Minimal API (`MapXxxEndpoints`) |
| `Infrastructure/` | `CurrentUser` (nagłówek `X-User-Id`), klucz admina, mapowanie błędów na ProblemDetails |
| `Data/` | `AppDbContext`, `SeedData`, `Migrations/` |
| `Extensions/` | Rejestracja DI i mapowanie endpointów, żeby `Program.cs` był krótki |

Nowa funkcja = model → DTO → serwis (+ rejestracja w `AddAppServices`) → endpointy (+ `MapAppEndpoints`).

Migracje: `dotnet tool restore` raz, potem
`dotnet ef migrations add <Nazwa> -p backend/Kibic.Api -o Data/Migrations`.

## Symulowane na potrzeby demo

- **Skan 3D na standzie Orange.** Kontrakt API (sesja, parowanie, wynik skanu) jest gotowy. Wynik skanu to jednak losowe wymiary, a awatar jest rysowany w SVG zamiast z modelu `.glb`.
- **Dane meczowe.** Gole i gwizdki wprowadza admin. Docelowo trafią tu z API dostawcy danych (np. Opta, Sportradar).
- **Logowanie.** Działa samym nickiem, bez haseł.
- **PvP:** stan pojedynku jest odpytywany co sekundę; docelowo SignalR.

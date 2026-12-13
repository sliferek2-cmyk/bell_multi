# Bell Multi

Projekt dla **co najmniej trzech osób na jednym serwerze dedykowanym Bellwright**. Każdy gracz ma móc budować we własnej osadzie i osobno przechodzić całą fabułę oraz zadania poboczne. Wersja klienta zgłoszona do pierwszej próby to `0.0.56036 (55934)` na Windows.

**Etap prac** — dostępne są dwa narzędzia diagnostyczne i testowy model reguł. Nie ma jeszcze paczki do instalacji w grze. Pełne rozdzielenie fabuły wymaga weryfikacji w ModKicie i próby na osobnym świecie testowym.

## Sprawdzenie nazw funkcji bez ModKitu

Jeśli masz już raport z manifestu, ten krok pozwala szukać nazw funkcji i pól związanych z graczami, osadami i zadaniami. Nie musisz ponownie analizować manifestu.

1. [Pobierz aktualny ZIP](https://github.com/sliferek2-cmyk/bell_multi/archive/refs/heads/main.zip), rozpakuj go i otwórz **Sprawdz-Funkcje.html** w Edge lub Chrome.
2. W Steam kliknij Bellwright prawym przyciskiem, wybierz **Zarządzaj → Przeglądaj pliki lokalne**. Następnie przejdź do **Bellwright → Binaries → Win64**.
3. Wskaż lokalny plik **BellwrightGame-Win64-Shipping.pdb**. Może zajmować ponad 2 GB. Czytnik przetwarza tabelę symboli partiami. Nie otwiera pliku EXE, procesu gry ani zapisu.
4. Sprawdź podgląd, kliknij **Pobierz raport TXT** i przekaż wyłącznie `bell_multi-funkcje.txt` w rozmowie. Jeśli czytnik zgłosi błąd, wystarczy jego treść. Nie przesyłaj pliku PDB.

Czytnik obsługuje format [MSF 7 i wybrane rekordy CodeView](https://llvm.org/docs/PDB/). Rozpoznaje wybrane nazwy wygenerowane przez Unreal Header Tool. W nawiasach kwadratowych pokazuje znalezione etykiety pól, bez typów, kierunku i kolejności argumentów. Raport nie zawiera ścieżek, adresów ani wartości z gry. Zestaw nazw może być niepełny, zwłaszcza gdy wydanie gry ma ograniczone symbole. Samo występowanie nazwy nie potwierdza możliwości wywołania funkcji w Blueprintach.

Podczas analizy szukamy odpowiedzi na trzy pytania.

- Czy serwer potrafi wskazać konkretnego budowniczego i osadę w chwili zakończenia budowy?
- Czy funkcje przyjmowania, sprawdzania i kończenia zadania rozróżniają graczy należących do tej samej frakcji?
- Czy po odtworzeniu świata można powiązać właściciela z jego osadą, etapem zadania i otrzymaną nagrodą?

## Raport z manifestu

1. [Pobierz projekt ZIP](https://github.com/sliferek2-cmyk/bell_multi/archive/refs/heads/main.zip), rozpakuj go i otwórz **Sprawdz-Bellwright.html** w Edge, Chrome lub Firefox.
2. W bibliotece Steam kliknij Bellwright prawym przyciskiem, wybierz **Zarządzaj → Przeglądaj pliki lokalne**. Przeciągnij do otwartej strony **Manifest_UFSFiles_Win64.txt** z folderu obok `BellwrightGame.exe`. Wystarczy jedna kopia z komputera gracza.
3. Sprawdź podgląd, kliknij **Pobierz raport TXT** i przekaż plik `bell_multi-raport.txt` w rozmowie. Jeśli znasz wersję serwera, podaj ją osobno. Raport nie odczytuje numeru wersji.

Narzędzie działa lokalnie i niczego nie wysyła. Raport zawiera liczniki i do 160 pasujących ścieżek na kategorię. Filtr szuka nazw powiązanych z graczami, osadami i zadaniami. Pomija część zasobów graficznych i dźwiękowych. Nazwy z manifestu pomagają wskazać miejsca do sprawdzenia w edytorze. Same nie potwierdzają, że logikę da się zmienić. Jeśli raport pokaże same kontenery, też można go przekazać.

Nie umieszczaj w publicznym repozytorium manifestów, raportów, plików gry, zapisów, logów, identyfikatorów graczy ani konfiguracji serwera. Narzędzie nie wymaga uprawnień administratora.

## Co sprawdza model

Plik [prototype/world.mjs](prototype/world.mjs) opisuje zachowanie serwera na fikcyjnych danych. Używa przykładowych etapów i identyfikatorów. Nie łączy się z Bellwright. Nie kopiuj plików projektu do folderu Mods.

- Każdy profil w danym świecie ma własną osadę, budynki, dziennik i listę przyznanych nagród. Pierwszy test zakłada po jednej osadzie na gracza, bez współzarządzania.
- Wspólna definicja zadania może być na innym etapie u każdego gracza. Warunki kolejnego rozdziału zależą od osobistego postępu.
- Zmiana kolejności dołączania po odtworzeniu stanu z JSON nie zmienia właściciela. Powtórzenie zdarzenia nie powinno dawać drugiej nagrody.
- Funkcje modelu przyjmują zdarzenia już sprawdzone przez serwer. Docelowo serwer musi ustalać tożsamość z połączenia i sam potwierdzać realizację celu. Model nie obsługuje sieci, plików zapisu gry ani dialogów.

Testy dla osób rozwijających projekt wymagają Node.js 20 lub nowszego. W katalogu projektu uruchom `node --test`. Narzędzie HTML działa bez Node.js.

### Scenariusz z budową

A i B przyjmują przykładowe zadanie budowy kurnika. C jeszcze go nie przyjmuje. Po ukończeniu budowy przez A tylko A może zdać relację i otrzymać nagrodę. Po wznowieniu świata B nadal jest przed budową, a C może dopiero przyjąć zadanie. Ponowne dostarczenie tego samego zdarzenia nie zalicza następnej budowy.

To uproszczony scenariusz do testowania reguł. Funkcja `constructionCompleted` zakłada, że wiarygodne identyfikatory budowniczego, osady, budynku i typu dostarcza serwer. Trzeba jeszcze ustalić, czy gra udostępnia te dane, szczególnie gdy budowę kończy mieszkaniec lub miejsce zadania jest wspólne.

## Próba w grze

[Twórcy potwierdzili obsługę modów na serwerach dedykowanych](https://store.steampowered.com/news/app/1812450/view/694279538276829397). [Dokumentacja edytora](https://modding.playbellwright.com/modding_basics/basic_modkit_usage) opisuje ograniczenia dostępu z Blueprintów do kodu gry. [Bellwright ModKit](https://store.epicgames.com/en-US/p/bellwright-modkit) będzie potrzebny do przygotowania i spakowania moda oficjalną metodą.

| Kolejny test w ModKicie i na oddzielnym serwerze | Warunek powodzenia |
| --- | --- |
| Inicjalizacja moda i połączenia | Sprawdzić [OnModInitialized w ModLogicBlueprint](https://store.steampowered.com/news/app/1812450/view/529850584204841444). Serwer rozpoznaje trzy powracające konta niezależnie od nicku i kolejności logowania. |
| Budowanie | A, B i C zakładają własne osady. Serwer wiąże nowy budynek z osadą właściwego gracza i rozstrzyga próbę budowy w cudzej osadzie. |
| Fabuła i zadania poboczne | A kończy zadanie, B jest w połowie, C może dopiero je przyjąć od tej samej postaci. Każdy widzi właściwy dialog, znacznik, dziennik i własną nagrodę. |
| Zmiana świata | Po wyzwoleniu wioski przez A gracze B i C muszą móc samodzielnie rozegrać swój etap. Sprawdzić dostęp do warunków dialogów, zdarzeń i stanu wioski. Sam oddzielny dziennik nie wystarcza. |
| Restart i późne dołączenie | C, A i B wracają w nowej kolejności. Ich osady i postęp pozostają bez zmian. Czwarty gracz zaczyna z czystym profilem. |

Jeżeli zdarzenie fabularne jest jednorazowe dla całej mapy i jego obsługa jest zamknięta w kodzie gry, pełna niezależność pozostanie nierozwiązana. Wspólne zaliczenie zadania wszystkim graczom nie spełnia założeń projektu.

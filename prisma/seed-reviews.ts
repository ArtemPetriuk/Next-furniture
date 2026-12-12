/**
 * Демо-відгуки для вітрини дипломного проєкту: npm run seed:reviews
 *
 * Скрипт можна запускати повторно: він створює (або знаходить) демо-авторів
 * з адресами @example.com, видаляє їхні старі відгуки й додає ці заново.
 * Відгуки реальних користувачів не чіпає.
 */
import { PrismaClient } from "@prisma/client";
import { hashSync } from "bcrypt";
import { randomBytes } from "crypto";

const prisma = new PrismaClient();

const DEMO_EMAIL = (n: number) =>
  `demo-reviewer-${String(n).padStart(2, "0")}@example.com`;

// Імена, як люди підписуються в магазинах: хтось повністю, хтось лише ім'ям
const REVIEWERS = [
  "Anna K.",
  "Marcin Wójcik",
  "Kasia",
  "Tomasz Z.",
  "Magdalena Nowak",
  "Piotr",
  "Ola W.",
  "Krzysztof Lewandowski",
  "Monika D.",
  "Paweł",
  "Agnieszka Mazur",
  "Michał K.",
  "Joanna",
  "Łukasz B.",
  "Ewa Kamińska",
  "Bartek",
  "Natalia S.",
  "Grzegorz P.",
  "Karolina",
  "Adam Szymański",
  "Iza",
  "Robert J.",
  "Dominika Zielińska",
  "Kuba",
] as const;

type Reviewer = (typeof REVIEWERS)[number];
type DemoReview = [Reviewer, number, string];

// Ключ — початок назви товару; товар шукаємо через startsWith
const REVIEWS: Record<string, DemoReview[]> = {
  "Kanapa Milano": [
    [
      "Anna K.",
      5,
      "Wzięłam 3-osobową do małego salonu i pasuje idealnie. Siedzisko raczej twarde, ale mi to odpowiada, nic się nie zapada.",
    ],
    [
      "Michał K.",
      4,
      "Ładna i porządnie zrobiona. Minus za to, że kurier przyjechał dzień później niż było w mailu. Sama kanapa super",
    ],
    [
      "Karolina",
      5,
      "polecam!! siedzimy na niej z mężem co wieczór i dalej wygląda jak nowa",
    ],
    [
      "Grzegorz P.",
      4,
      "Dobra kanapa za te pieniądze. Poduszki mogłyby być trochę grubsze.",
    ],
  ],
  "Pufa tapicerowana ze schowkiem": [
    [
      "Kasia",
      5,
      "Duża pufa w przedpokoju, w środku chowam czapki i szaliki. Wieko trzyma się dobrze.",
    ],
    [
      "Bartek",
      4,
      "Mała jest naprawdę mała, 40 cm to tak pod nogi przy biurku. Ale jakość ok",
    ],
    [
      "Iza",
      5,
      "Kupiłam dwie do sypialni, wyglądają lepiej niż na zdjęciach :)",
    ],
  ],
  "Kanapa skórzana": [
    [
      "Krzysztof Lewandowski",
      5,
      "Skóra pachnie skórą, a nie plastikiem, co przy tej cenie było dla mnie najważniejsze. Pikowania równe, nic nie odstaje.",
    ],
    [
      "Magdalena Nowak",
      4,
      "Mamy wersję z funkcją spania. Rozkładanie wymaga trochę siły, ale jako spanie dla gości daje radę.",
    ],
    [
      "Adam Szymański",
      5,
      "Stoi w gabinecie od kilku miesięcy, robi robotę. Na początku była dość twarda, teraz się ułożyła.",
    ],
  ],
  "Szafa 3-drzwiowa": [
    [
      "Tomasz Z.",
      4,
      "Składanie zajęło mi z bratem jakieś 3 godziny. Instrukcja mogłaby być czytelniejsza, ale wszystkie śruby były w komplecie.",
    ],
    [
      "Joanna",
      5,
      "Wzięłam z drążkiem, mieści się cała moja garderoba. Drzwi się nie rozjeżdżają.",
    ],
    [
      "Kuba",
      3,
      "Szafa ok, ale jedne drzwi trzeba było wyregulować bo się nie domykały. Po regulacji gra",
    ],
  ],
  "Stół jadalniany Drewno": [
    [
      "Marcin Wójcik",
      5,
      "Lity dąb, czuć to po wadze :) wzięliśmy 160x90 i spokojnie siada 6 osób.",
    ],
    [
      "Agnieszka Mazur",
      5,
      "Piękne usłojenie, każdy kto przychodzi pyta skąd stół. Tylko z gorącymi garnkami ostrożnie, podkładki obowiązkowo",
    ],
    [
      "Robert J.",
      4,
      "Solidny stół. Nogi przykręca się w 15 minut. Odejmuję gwiazdkę za długi czas dostawy.",
    ],
    ["Natalia S.", 5, "Mamy 120x80 do kuchni, idealny rozmiar dla dwójki."],
  ],
  "Biurko komputerowe": [
    [
      "Łukasz B.",
      5,
      "Wersja z regulacją wysokości, silnik cichy, pracuję teraz pół dnia na stojąco. Najlepszy zakup do home office.",
    ],
    [
      "Bartek",
      4,
      "160 cm mieści dwa monitory i jeszcze zostaje miejsce. Blat lekko się rysuje, więc dałem matę.",
    ],
    [
      "Monika D.",
      5,
      "Kupione dla syna, 120 cm do jego pokoju w sam raz. Złożył sam w godzinę.",
    ],
  ],
  "Komoda z szufladami": [
    [
      "Ola W.",
      5,
      "Szuflady głębokie, wchodzą całe swetry. Prowadnice chodzą gładko.",
    ],
    [
      "Grzegorz P.",
      4,
      "Komoda ładna, tylko przy składaniu trzeba uważać żeby nie pomylić tylnych ścianek szuflad. Poza tym bez zastrzeżeń.",
    ],
    [
      "Dominika Zielińska",
      5,
      "Wzięłam 6 szuflad do sypialni, mieści wszystko i jeszcze zostało miejsce",
    ],
  ],
  "Kanapa narożna": [
    [
      "Adam Szymański",
      5,
      "Narożnik L, cała rodzina się mieści przy filmie. Materiał łatwo się czyści, sprawdzone po soku od dzieci ;)",
    ],
    [
      "Anna K.",
      4,
      "Wygodny, ale zmierzcie dokładnie pokój przed zamówieniem, u nas wszedł na styk.",
    ],
    [
      "Paweł",
      5,
      "U-kształt to bestia, ale w dużym salonie wygląda świetnie. Montaż bez problemów.",
    ],
    [
      "Ewa Kamińska",
      3,
      "Sam narożnik wygodny, natomiast po paru miesiącach jedna poduszka trochę się spłaszczyła. Zobaczymy jak dalej.",
    ],
  ],
  "Stół kawowy Szklany": [
    [
      "Karolina",
      5,
      "Okrągły, szkło grube i stabilne. Odciski palców widać, ale to szkło, wiadomo.",
    ],
    [
      "Michał K.",
      4,
      "Fajnie optycznie powiększa salon. Prostokątny trochę niższy niż się spodziewałem.",
    ],
    ["Magdalena Nowak", 5, "Prosty i elegancki, dokładnie tego szukałam."],
  ],
  "Łóżko kontynentalne premium": [
    [
      "Agnieszka Mazur",
      5,
      "Pierwszy raz mam łóżko kontynentalne i nie wrócę do zwykłego. Topper robi robotę, śpi się jak w hotelu.",
    ],
    [
      "Marcin Wójcik",
      5,
      "180x200, wysokie i bardzo wygodne. Wniesienie na 3 piętro bez windy to było wyzwanie, ale ekipa dała radę",
    ],
    [
      "Iza",
      4,
      "Bardzo wygodne, tylko przez pierwsze dni był lekki zapach nowości. Przewietrzyło się.",
    ],
  ],
  "Łóżko małżeńskie": [
    ["Piotr", 4, "Solidna rama, nic nie skrzypi nawet po kilku miesiącach."],
    ["Natalia S.", 5, "160x200, prosty design, pasuje do wszystkiego. Polecam"],
    [
      "Tomasz Z.",
      5,
      "Skręcone w godzinę, stabilne. Za tę cenę naprawdę dobry stosunek jakości do ceny.",
    ],
  ],
  "Krzesło biurowe": [
    [
      "Łukasz B.",
      4,
      "Z podłokietnikami. Na 8h pracy wystarcza, choć do fotela za 1500 zł mu daleko, wiadomo.",
    ],
    [
      "Kasia",
      5,
      "Wygodne i nie zajmuje dużo miejsca. Kółka nie rysują paneli.",
    ],
    [
      "Kuba",
      3,
      "ok krzesło ale po pół roku zaczęło lekko skrzypieć przy odchylaniu. psiknąłem WD40 i jest spokój",
    ],
  ],
  "Krzesło do jadalni": [
    [
      "Ewa Kamińska",
      5,
      "Kupiliśmy 6 tapicerowanych do stołu, wygodne nawet na długie rodzinne obiady.",
    ],
    [
      "Krzysztof Lewandowski",
      4,
      "Drewniane, solidne. Dokupiłem filcowe podkładki pod nogi, bo na panelach trochę hałasowały.",
    ],
    ["Joanna", 5, "Metalowe do kuchni, lekkie i łatwo się myją. Polecam"],
  ],
  "Kanapa Oslo": [
    [
      "Ola W.",
      5,
      "Oslo 2-osobowa do kawalerki, w sam raz. Drewniane nóżki wyglądają bardzo ładnie.",
    ],
    [
      "Robert J.",
      4,
      "Wygodna do siedzenia, do leżenia trochę za krótka jak ktoś ma 190 cm jak ja :)",
    ],
    [
      "Dominika Zielińska",
      5,
      "Druga kanapa z tego sklepu i znowu jestem zadowolona.",
    ],
  ],
  "Szafa przesuwna": [
    [
      "Paweł",
      5,
      "200 cm do sypialni, drzwi przesuwają się cicho i lekko. Duży plus, że nic nie wystaje jak w zwykłej szafie.",
    ],
    [
      "Monika D.",
      4,
      "Dobra szafa, montaż jednak zajął cały dzień. Warto mieć drugą osobę do pomocy.",
    ],
    [
      "Michał K.",
      5,
      "Wymiary zgodne z opisem co do centymetra, weszła idealnie we wnękę.",
    ],
  ],
  "Fotel uszak": [
    [
      "Magdalena Nowak",
      5,
      "Wzięłam z podnóżkiem, mój ulubiony kącik do czytania. Uszy faktycznie chronią przed przeciągiem haha",
    ],
    [
      "Grzegorz P.",
      5,
      "Prezent dla taty, jest zachwycony. Siedzi w nim codziennie z gazetą.",
    ],
    [
      "Bartek",
      4,
      "Wygodny, solidny. Kolor na żywo minimalnie ciemniejszy niż na zdjęciu.",
    ],
  ],
  "Stolik nocny": [
    [
      "Anna K.",
      5,
      "Kupiłam dwa z szufladą, mieści się telefon, książka i krem. Proste i ładne.",
    ],
    ["Adam Szymański", 4, "Mały i zgrabny, ale szuflada mogłaby być głębsza."],
    [
      "Karolina",
      5,
      "bez szuflady, bo i tak nic tam nie trzymam :) wygląda super przy łóżku",
    ],
  ],
  "Łóżko z pojemnikiem": [
    [
      "Agnieszka Mazur",
      5,
      "Pojemnik ogromny, schowałam tam całą pościel i walizki. Podnośnik działa płynnie.",
    ],
    [
      "Tomasz Z.",
      4,
      "Łóżko dobre, podnoszenie stelaża na początku wymaga trochę siły. Z czasem chodzi lżej.",
    ],
    [
      "Iza",
      5,
      "W małym mieszkaniu każdy schowek na wagę złota. Polecam wersję z pojemnikiem.",
    ],
  ],
  "Krzesło barowe": [
    [
      "Łukasz B.",
      5,
      "Obrotowe przy wyspie w kuchni, dzieciaki uwielbiają się kręcić :D",
    ],
    [
      "Kasia",
      4,
      "Wysokie pasują do blatu 90 cm. Siedzisko trochę twarde przy dłuższym siedzeniu.",
    ],
    ["Piotr", 5, "Proste, stabilne, nie chwieją się. Wziąłem 3 sztuki."],
  ],
  "Regał książkowy": [
    [
      "Dominika Zielińska",
      5,
      "5 półek, zmieściłam całą swoją biblioteczkę. Półki się nie wyginają, a stoi tam sporo ciężkich albumów.",
    ],
    [
      "Kuba",
      4,
      "Fajny regał, warto przykręcić do ściany, zwłaszcza jak są dzieci w domu.",
    ],
    ["Krzysztof Lewandowski", 5, "Solidny i prosty w montażu."],
  ],
  "Fotel obrotowy": [
    ["Michał K.", 5, "Siatkowy, plecy się nie pocą latem, ogromny plus."],
    [
      "Ewa Kamińska",
      4,
      "Skórzany wygląda elegancko w gabinecie. Wolałabym trochę wyższe oparcie, ale jest ok.",
    ],
    [
      "Marcin Wójcik",
      5,
      "Tkanina, wygodny, łatwa regulacja wysokości. Po 3 miesiącach bez zarzutu",
    ],
  ],
  "Regał wiszący": [
    [
      "Natalia S.",
      5,
      "Średni nad biurkiem, trzyma książki i kwiatki. Montaż prosty, potrzebna wiertarka.",
    ],
    [
      "Paweł",
      4,
      "Dobry, tylko do płyty g-k trzeba dokupić odpowiednie kołki, inaczej nie wieszałbym na nim nic ciężkiego.",
    ],
    ["Ola W.", 5, "mały do łazienki na kosmetyki, super wygląda"],
  ],
  "Regał na wino": [
    [
      "Robert J.",
      5,
      "24 butelki, stoi w jadalni i robi wrażenie na gościach. Butelki leżą stabilnie.",
    ],
    ["Monika D.", 5, "Prezent dla męża, trafiony :)"],
    [
      "Adam Szymański",
      4,
      "Ładny regał, trochę zajęło wypoziomowanie go na krzywej podłodze.",
    ],
  ],
  "Regał metalowy": [
    [
      "Bartek",
      5,
      "Czarny do garażu, udźwig spory, stoją na nim farby i narzędzia.",
    ],
    [
      "Joanna",
      4,
      "Z kółkami do pracowni, wygodnie go przestawiać. Montaż zajął mi więcej niż myślałam, sporo śrubek.",
    ],
    ["Grzegorz P.", 5, "Prosty, mocny, tani. Czego chcieć więcej"],
  ],
  "Półka ścienna Hexagon": [
    [
      "Karolina",
      5,
      "Zestaw 3 szt. nad kanapą, ułożyłam w plaster miodu i wygląda obłędnie!",
    ],
    [
      "Iza",
      4,
      "Ładne, ale powieszenie ich równo to była zabawa na całe popołudnie :)",
    ],
    ["Anna K.", 5, "Kupiłam drugi zestaw, bo pierwszy tak dobrze wyglądał"],
  ],
  "Ławka ogrodowa": [
    [
      "Krzysztof Lewandowski",
      5,
      "Z oparciem, stoi na tarasie cały sezon. Po deszczu wystarczy przetrzeć.",
    ],
    [
      "Agnieszka Mazur",
      4,
      "Ładna ławka, przed zimą warto zabezpieczyć drewno impregnatem.",
    ],
    ["Piotr", 5, "3-osobowa, solidna, siedzimy całą rodziną przy grillu"],
  ],
  "Krzesło ogrodowe": [
    [
      "Magdalena Nowak",
      5,
      "Składane, po sezonie chowam do piwnicy i nie zajmują miejsca.",
    ],
    ["Kuba", 4, "Plastikowe, lekkie i tanie, na działkę w sam raz."],
  ],
  "Zestaw ogrodowy": [
    [
      "Marcin Wójcik",
      5,
      "4 krzesła + stół na taras, wszystko stabilne i ładnie wykończone. Polecam!",
    ],
    [
      "Dominika Zielińska",
      5,
      "Wersja z 2 krzesłami na balkon, poranna kawa smakuje lepiej ;)",
    ],
    [
      "Tomasz Z.",
      3,
      "Zestaw ok, ale stół trochę się chwiał na nierównej kostce. Podłożyłem podkładki i jest dobrze.",
    ],
  ],
  "Skrzynia ogrodowa na poduszki": [
    [
      "Ewa Kamińska",
      5,
      "500L, mieszczą się wszystkie poduszki z leżaków i jeszcze parasol. Po ulewie w środku sucho.",
    ],
    [
      "Michał K.",
      4,
      "Spełnia zadanie, chociaż wieko mogłoby mieć jakąś blokadę.",
    ],
    [
      "Natalia S.",
      5,
      "Super sprawa, nie trzeba już nosić poduszek do domu przed każdym deszczem.",
    ],
  ],
  "Sofa modułowa": [
    [
      "Kasia",
      5,
      "Najlepsze jest to, że można przestawić układ jak nam się znudzi. 5 modułów, bardzo wygodna.",
    ],
    [
      "Łukasz B.",
      5,
      "Moduły trzymają się razem, nie rozjeżdżają się przy siadaniu. Super",
    ],
    [
      "Monika D.",
      4,
      "Wygodna, tylko trochę głęboka dla niskich osób, dokładam poduszkę za plecy.",
    ],
  ],
  "Leżak ogrodowy": [
    ["Ola W.", 5, "Z poduszką, czytam na nim całe weekendy w ogrodzie."],
    [
      "Paweł",
      4,
      "Składany, łatwo się składa, ale regulacja oparcia chodzi trochę topornie.",
    ],
    ["Agnieszka Mazur", 5, "Wygodny i stabilny, kupiłam od razu dwa."],
  ],
  "Stół rozkładany": [
    [
      "Grzegorz P.",
      5,
      "Na co dzień 120 cm, na święta rozkładamy i siada 8 osób. Mechanizm prosty.",
    ],
    [
      "Anna K.",
      4,
      "Dobry stół, przy łączeniu blatów widać minimalną szczelinę, ale to chyba normalne w rozkładanych.",
    ],
    ["Robert J.", 5, "Polecam do mniejszego mieszkania"],
  ],
  "Słupek łazienkowy": [
    [
      "Joanna",
      5,
      "170 cm z koszem cargo, wszystkie ręczniki i chemia w jednym miejscu. Kosz wysuwa się płynnie.",
    ],
    [
      "Iza",
      4,
      "Fajny, wąski, wszedł w róg łazienki. Trochę się namęczyłam z montażem kosza.",
    ],
    ["Adam Szymański", 5, "Wilgoć mu nie szkodzi, po pół roku dalej jak nowy."],
  ],
  "Szafka pod umywalkę": [
    [
      "Magdalena Nowak",
      5,
      "Szuflady faktycznie zamykają się cicho, bardzo to lubię. 80 cm idealnie pod naszą umywalkę.",
    ],
    [
      "Bartek",
      4,
      "Dobra szafka, ale przed zamówieniem sprawdźcie, gdzie macie odpływ, u nas trzeba było przesunąć syfon.",
    ],
    ["Dominika Zielińska", 5, "Elegancka i pojemna, polecam"],
  ],
  "Szafa z lustrem": [
    [
      "Tomasz Z.",
      5,
      "Lustro 2x w przedpokoju, optycznie powiększa całe pomieszczenie. Bardzo zadowolony",
    ],
    [
      "Karolina",
      4,
      "Lustro dobre, nic nie zniekształca. Montaż długi, ale do zrobienia samemu.",
    ],
    [
      "Ewa Kamińska",
      5,
      "Solidna szafa, drzwi z lustrem dość ciężkie, ale zawiasy trzymają.",
    ],
  ],
  "Łóżko pojedyncze": [
    ["Piotr", 5, "90x200 dla córki, stabilne, nic nie skrzypi."],
    ["Natalia S.", 4, "Proste łóżko do pokoju gościnnego, spełnia swoją rolę."],
    [
      "Krzysztof Lewandowski",
      5,
      "Wziąłem dla siebie do kawalerki 100x200, w sam raz",
    ],
  ],
  "Bambusowy regał do łazienki": [
    [
      "Ola W.",
      5,
      "Bambus wygląda ciepło i naturalnie, w łazience bez okna nic mu się nie dzieje.",
    ],
    [
      "Kuba",
      4,
      "Tani i ladny, troche sie chwial na plytkach, podkleilem filcowe podkladki i jest ok",
    ],
    ["Kasia", 5, "5 półek, stoi przy prysznicu, ręczniki zawsze pod ręką"],
  ],
  "Szafka lustrzana LED": [
    [
      "Agnieszka Mazur",
      5,
      "Podświetlenie LED świetne do makijażu, światło nie jest zbyt zimne.",
    ],
    [
      "Marcin Wójcik",
      4,
      "Dobra szafka, podłączenie oświetlenia lepiej zlecić elektrykowi.",
    ],
    [
      "Monika D.",
      5,
      "3-drzwiowa, mieści wszystko co mamy w łazience. Lustro bardzo dobrej jakości",
    ],
  ],
  "Łóżko piętrowe": [
    [
      "Michał K.",
      5,
      "Dla dwóch synów, stabilne, drabinka solidna. Chłopaki zachwyceni",
    ],
    [
      "Magdalena Nowak",
      5,
      "3-osobowe z wysuwanym spaniem, idealne jak przyjeżdżają kuzyni.",
    ],
    [
      "Paweł",
      4,
      "Dobre łóżko, ale montaż to wyzwanie, zarezerwujcie sobie całe popołudnie.",
    ],
  ],
  "Toaletka kosmetyczna z lustrem": [
    [
      "Karolina",
      5,
      "Zestaw z pufą, spełnienie marzeń :) lustro z podświetleniem to rewelacja przy makijażu.",
    ],
    [
      "Anna K.",
      5,
      "Ładna i niezbyt duża, zmieściła się w sypialni obok szafy.",
    ],
    [
      "Dominika Zielińska",
      4,
      "Bardzo ładna, tylko blat mógłby być odrobinę głębszy.",
    ],
  ],
  "Szafka na buty z siedziskiem": [
    [
      "Adam Szymański",
      5,
      "90 cm, mieści buty całej rodziny, a siedzisko przydaje się przy ubieraniu dzieci.",
    ],
    [
      "Joanna",
      4,
      "Fajna, tylko na kozaki za niska, mieszczą się głównie półbuty i trampki.",
    ],
    ["Łukasz B.", 5, "Przedpokój wreszcie ogarnięty"],
  ],
  "Fotel Gamingowy PRO": [
    [
      "Bartek",
      5,
      "Wersja z RGB, wygląda kozacko na streamie haha. Poduszka lędźwiowa naprawdę pomaga.",
    ],
    [
      "Kuba",
      5,
      "Siedzę po 6-8h dziennie i plecy już nie bolą tak jak na starym krześle.",
    ],
    [
      "Piotr",
      4,
      "Wygodny, ale dość szeroki, sprawdźcie czy zmieści się przy waszym biurku.",
    ],
    [
      "Robert J.",
      3,
      "Fotel spoko, ale podłokietniki po kilku miesiącach lekko się poluzowały, trzeba było dokręcić.",
    ],
  ],
  "Szafa narożna": [
    [
      "Grzegorz P.",
      5,
      "Wykorzystała martwy róg w sypialni, mieści bardzo dużo.",
    ],
    [
      "Ola W.",
      4,
      "Trzeba dokładnie zmierzyć narożnik, ale jak już stoi to super.",
    ],
    [
      "Krzysztof Lewandowski",
      5,
      "Lewa wersja, drzwi chodzą równo, wszystko pasowało.",
    ],
  ],
};

// Дати розкидані між травнем і початком грудня; детерміновано, щоб
// повторний запуск давав ту саму картину
const FROM = new Date("2026-05-10T00:00:00Z").getTime();
const TO = new Date("2026-12-08T00:00:00Z").getTime();
function reviewDate(seed: number) {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  const fraction = x - Math.floor(x);
  return new Date(FROM + Math.floor(fraction * (TO - FROM)));
}

async function main() {
  // Перевірка даних: один автор — один відгук на товар, оцінка 1–5
  for (const [name, reviews] of Object.entries(REVIEWS)) {
    const authors = reviews.map(([who]) => who);
    if (new Set(authors).size !== authors.length) {
      throw new Error(`Powtórzony autor w „${name}”`);
    }
    if (reviews.some(([, rating]) => rating < 1 || rating > 5)) {
      throw new Error(`Zła ocena w „${name}”`);
    }
  }

  const userIds = new Map<Reviewer, number>();
  for (let index = 0; index < REVIEWERS.length; index++) {
    const fullName = REVIEWERS[index];
    const email = DEMO_EMAIL(index + 1);
    const user = await prisma.user.upsert({
      where: { email },
      update: { fullName },
      create: {
        email,
        fullName,
        // Випадковий пароль: під демо-авторами ніхто не входить
        password: hashSync(randomBytes(24).toString("hex"), 10),
        verified: new Date(),
      },
      select: { id: true },
    });
    userIds.set(fullName, user.id);
  }

  const removed = await prisma.review.deleteMany({
    where: { userId: { in: Array.from(userIds.values()) } },
  });

  let created = 0;
  let seed = 1;
  for (const [name, reviews] of Object.entries(REVIEWS)) {
    const products = await prisma.product.findMany({
      where: { name: { startsWith: name } },
      select: { id: true },
    });
    if (products.length !== 1) {
      console.warn(
        `⚠️  „${name}”: znaleziono ${products.length} produktów, pomijam`,
      );
      continue;
    }
    const result = await prisma.review.createMany({
      data: reviews.map(([who, rating, text]) => ({
        productId: products[0].id,
        userId: userIds.get(who)!,
        rating,
        text,
        createdAt: reviewDate(seed++),
      })),
    });
    created += result.count;
  }

  console.log(
    `Usunięto starych demo-opinii: ${removed.count}, dodano: ${created}`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

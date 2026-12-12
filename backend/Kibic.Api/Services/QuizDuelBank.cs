namespace Kibic.Api.Services;

/// <summary>Pytanie do pojedynku: pierwsza odpowiedź jest poprawna (kolejność tasuje serwer).</summary>
public record DuelQuestion(string Text, string[] Options);

/// <summary>
/// Pytania o reprezentację Polski — tylko fakty historyczne, które się nie zmieniają
/// (bez „obecnego selekcjonera” itp.).
/// </summary>
public static class QuizDuelBank
{
    public static readonly DuelQuestion[] Questions =
    [
        new("Kto ma najwięcej goli w historii reprezentacji Polski?", ["Robert Lewandowski", "Włodzimierz Lubański", "Grzegorz Lato", "Kazimierz Deyna"]),
        new("Kto ma najwięcej występów w reprezentacji Polski?", ["Robert Lewandowski", "Jakub Błaszczykowski", "Michał Żewłakow", "Grzegorz Lato"]),
        new("W których latach Polska zajęła 3. miejsce na mistrzostwach świata?", ["1974 i 1982", "1978 i 1986", "1970 i 1974", "1982 i 1986"]),
        new("Kto został królem strzelców mundialu 1974?", ["Grzegorz Lato", "Andrzej Szarmach", "Kazimierz Deyna", "Robert Gadocha"]),
        new("Na jakich igrzyskach Polska zdobyła złoty medal w piłce nożnej?", ["Monachium 1972", "Montreal 1976", "Barcelona 1992", "Moskwa 1980"]),
        new("Kto bronił w słynnym meczu z Anglią na Wembley w 1973 roku?", ["Jan Tomaszewski", "Józef Młynarczyk", "Artur Boruc", "Jerzy Dudek"]),
        new("Jakim wynikiem zakończył się mecz Anglia – Polska na Wembley w 1973 roku?", ["1:1", "0:0", "2:1 dla Polski", "1:0 dla Anglii"]),
        new("Kto strzelił gola dla Polski na Wembley w 1973 roku?", ["Jan Domarski", "Grzegorz Lato", "Kazimierz Deyna", "Robert Gadocha"]),
        new("Z jakim krajem Polska współorganizowała Euro 2012?", ["Ukrainą", "Niemcami", "Czechami", "Litwą"]),
        new("Z kim Polska zagrała w meczu otwarcia Euro 2012?", ["Z Grecją", "Z Rosją", "Z Czechami", "Z Hiszpanią"]),
        new("Na jakim etapie Polska odpadła z Euro 2016?", ["W ćwierćfinale", "W 1/8 finału", "W półfinale", "W fazie grupowej"]),
        new("Z kim Polska przegrała po rzutach karnych w ćwierćfinale Euro 2016?", ["Z Portugalią", "Z Niemcami", "Z Walią", "Z Francją"]),
        new("Kogo Polska wyeliminowała w 1/8 finału Euro 2016?", ["Szwajcarię", "Irlandię Północną", "Ukrainę", "Chorwację"]),
        new("Kto był selekcjonerem Polski na Euro 2016?", ["Adam Nawałka", "Franciszek Smuda", "Jerzy Brzęczek", "Leo Beenhakker"]),
        new("Na którym Euro Polska zagrała po raz pierwszy?", ["Euro 2008", "Euro 2004", "Euro 2012", "Euro 1996"]),
        new("Kto prowadził Polskę na jej pierwszym Euro w 2008 roku?", ["Leo Beenhakker", "Paweł Janas", "Franciszek Smuda", "Jerzy Engel"]),
        new("Kto był trenerem Polski na mundialu 1974?", ["Kazimierz Górski", "Antoni Piechniczek", "Jacek Gmoch", "Ryszard Kulesza"]),
        new("Kto był trenerem Polski na mundialu 1982?", ["Antoni Piechniczek", "Kazimierz Górski", "Wojciech Łazarek", "Jacek Gmoch"]),
        new("Kto strzelił hat-tricka Belgii na mundialu 1982?", ["Zbigniew Boniek", "Grzegorz Lato", "Andrzej Szarmach", "Włodzimierz Smolarek"]),
        new("W jakim włoskim klubie grał Zbigniew Boniek?", ["Juventus", "AC Milan", "Inter Mediolan", "Napoli"]),
        new("Z kim Polska rozegrała swój pierwszy oficjalny mecz w 1921 roku?", ["Z Węgrami", "Z Czechosłowacją", "Z Rumunią", "Ze Szwecją"]),
        new("Kto strzelił 4 gole Brazylii na mundialu 1938?", ["Ernest Wilimowski", "Fryderyk Scherfke", "Leonard Piątek", "Gerard Wodarz"]),
        new("Kto odpadł z Polską w 1/8 finału mundialu 2022 — kto nas wyeliminował?", ["Francja", "Argentyna", "Anglia", "Chorwacja"]),
        new("Kto obronił rzut karny Leo Messiego na mundialu 2022?", ["Wojciech Szczęsny", "Łukasz Fabiański", "Bartłomiej Drągowski", "Łukasz Skorupski"]),
        new("Kto był selekcjonerem Polski na mundialu 2022?", ["Czesław Michniewicz", "Paulo Sousa", "Adam Nawałka", "Jerzy Brzęczek"]),
        new("Z którą drużyną Polska grała w grupie mundialu 2018?", ["Z Kolumbią", "Z Meksykiem", "Z Argentyną", "Z Danią"]),
        new("Jaki był wynik meczu Polska – Francja na Euro 2024?", ["1:1", "0:2", "1:3", "2:2"]),
        new("Z którego klubu Robert Lewandowski przeszedł do Borussii Dortmund?", ["Lech Poznań", "Legia Warszawa", "Znicz Pruszków", "Wisła Kraków"]),
        new("Do jakiego klubu Robert Lewandowski przeszedł w 2022 roku?", ["FC Barcelona", "Real Madryt", "Chelsea", "Paris Saint-Germain"]),
        new("W jakim mieście stoi Stadion Narodowy?", ["W Warszawie", "W Chorzowie", "We Wrocławiu", "W Gdańsku"]),
        new("Kto zdobył zwycięskiego gola w meczu o 3. miejsce na mundialu 1974 z Brazylią?", ["Grzegorz Lato", "Kazimierz Deyna", "Andrzej Szarmach", "Henryk Kasperczak"]),
        new("Jak nazywa się słynny mecz Polski z RFN na mundialu 1974?", ["Mecz na wodzie", "Mecz na śniegu", "Cud nad Menem", "Mecz w deszczu"]),
        new("Kto był prezesem PZPN w latach 2012–2021?", ["Zbigniew Boniek", "Grzegorz Lato", "Michał Listkiewicz", "Cezary Kulesza"]),
        new("Kto nie strzelił rzutu karnego w serii z Portugalią na Euro 2016?", ["Jakub Błaszczykowski", "Robert Lewandowski", "Arkadiusz Milik", "Grzegorz Krychowiak"]),
    ];
}

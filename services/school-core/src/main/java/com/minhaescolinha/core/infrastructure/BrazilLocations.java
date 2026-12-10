package com.minhaescolinha.core.infrastructure;

import com.minhaescolinha.core.application.repositories.LocationCatalog;
import com.minhaescolinha.core.domain.School;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

@Component
class BrazilLocations implements LocationCatalog {
    private static final Set<String> WESTERN_AMAZONAS = Set.of(
        "Atalaia do Norte", "Benjamin Constant", "Boca do Acre", "Eirunepé", "Envira", "Guajará",
        "Ipixuna", "Itamarati", "Jutaí", "Lábrea", "Pauini", "São Paulo de Olivença", "Tabatinga");
    private final List<State> states;
    private final Map<Integer, City> cities;
    private final Map<String, List<City>> byState;

    BrazilLocations() throws IOException {
        var stateRows = new ArrayList<State>();
        var cityRows = new ArrayList<City>();
        try (var reader = new BufferedReader(new InputStreamReader(
                BrazilLocations.class.getResourceAsStream("/brazil-locations.txt"), StandardCharsets.UTF_8))) {
            for (String line; (line = reader.readLine()) != null;) {
                String[] fields = line.split("\\|", -1);
                if ("S".equals(fields[0])) stateRows.add(new State(fields[1], fields[2]));
                else cityRows.add(new City(Integer.parseInt(fields[1]), fields[2], fields[3], timezone(fields[2], fields[3])));
            }
        }
        states = List.copyOf(stateRows);
        cities = cityRows.stream().collect(Collectors.toUnmodifiableMap(City::code, Function.identity()));
        byState = cityRows.stream().collect(Collectors.groupingBy(City::state, Collectors.toUnmodifiableList()));
    }

    @Override public List<State> states() { return states; }
    @Override public List<City> cities(String state) { return byState.getOrDefault(state, List.of()); }
    @Override public Optional<City> find(School.Location location) {
        return Optional.ofNullable(cities.get(location.cityCode()))
            .filter(city -> "BR".equals(location.countryCode()) && city.state().equals(location.stateCode()));
    }

    private static String timezone(String state, String city) {
        if ("Fernando de Noronha".equals(city)) return "America/Noronha";
        return switch (state) {
            case "AC" -> "America/Rio_Branco";
            case "AM" -> WESTERN_AMAZONAS.contains(city) ? "America/Eirunepe" : "America/Manaus";
            case "RO" -> "America/Porto_Velho";
            case "RR" -> "America/Boa_Vista";
            case "MT" -> "America/Cuiaba";
            case "MS" -> "America/Campo_Grande";
            case "BA" -> "America/Bahia";
            case "PE", "PB" -> "America/Recife";
            case "AL", "SE" -> "America/Maceio";
            case "CE", "RN", "PI", "MA" -> "America/Fortaleza";
            case "PA", "AP" -> "America/Belem";
            case "TO" -> "America/Araguaina";
            default -> "America/Sao_Paulo";
        };
    }
}

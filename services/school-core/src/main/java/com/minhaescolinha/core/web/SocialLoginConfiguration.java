package com.minhaescolinha.core.web;

import com.minhaescolinha.core.domain.SocialProvider;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.net.URI;
import java.time.Clock;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicBoolean;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.core.env.Environment;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.config.oauth2.client.CommonOAuth2Provider;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClient;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizedClientRepository;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.web.SecurityFilterChain;

@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "core.social.enabled", havingValue = "true")
class SocialLoginConfiguration {
    private static final String API_PREFIX = "/api/school-core";
    private static final String CALLBACK = "/login/oauth2/code/";
    private static final String AUTHORIZATION = "/oauth2/authorization/";
    private static final Duration TICKET_LIFETIME = Duration.ofMinutes(2);
    private static final String FACEBOOK_GRAPH_VERSION = "v25.0";

    @Bean
    ClientRegistrationRepository socialRegistrations(Environment environment,
        @Value("${core.social.public-origin:http://localhost:3000}") String publicOrigin) {
        String origin = URI.create(publicOrigin).toString().replaceFirst("/$", "");
        List<ClientRegistration> registrations = new ArrayList<>();
        addRegistration(registrations, environment, origin, "google", CommonOAuth2Provider.GOOGLE);
        addRegistration(registrations, environment, origin, "facebook", CommonOAuth2Provider.FACEBOOK);
        if (registrations.isEmpty()) throw new IllegalStateException("Configure at least one social login provider");
        return new InMemoryClientRegistrationRepository(registrations);
    }

    private static void addRegistration(List<ClientRegistration> registrations, Environment environment,
                                        String origin, String id, CommonOAuth2Provider provider) {
        String prefix = "core.social." + id;
        String clientId = environment.getProperty(prefix + ".client-id", "");
        String secret = environment.getProperty(prefix + ".client-secret", "");
        if (clientId.isBlank() && secret.isBlank()) return;
        if (clientId.isBlank() || secret.isBlank()) throw new IllegalStateException("Incomplete social login configuration for " + id);

        var builder = provider.getBuilder(id).clientId(clientId).clientSecret(secret)
            .redirectUri(origin + API_PREFIX + CALLBACK + id);
        if (provider == CommonOAuth2Provider.GOOGLE) {
            builder.issuerUri("https://accounts.google.com")
                .clientSettings(ClientRegistration.ClientSettings.builder().requireProofKey(true).build());
        }
        if (provider == CommonOAuth2Provider.FACEBOOK) {
            builder.authorizationUri("https://www.facebook.com/" + FACEBOOK_GRAPH_VERSION + "/dialog/oauth")
                .tokenUri("https://graph.facebook.com/" + FACEBOOK_GRAPH_VERSION + "/oauth/access_token")
                .userInfoUri("https://graph.facebook.com/" + FACEBOOK_GRAPH_VERSION + "/me?fields=id,name,email")
                .scope("public_profile", "email");
        }
        registrations.add(builder.build());
    }

    @Bean
    @Order(1)
    SecurityFilterChain socialSecurity(HttpSecurity http, ClientRegistrationRepository registrations, Clock clock) throws Exception {
        return http.securityMatcher(AUTHORIZATION + "*", CALLBACK + "*")
            .authorizeHttpRequests(routes -> routes.anyRequest().permitAll())
            .sessionManagement(sessions -> sessions.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .oauth2Login(login -> login.clientRegistrationRepository(registrations)
                .authorizedClientRepository(ephemeralAuthorizedClients())
                .loginPage("/")
                .successHandler((request, response, authentication) -> {
                    OAuth2AuthenticationToken oauth = (OAuth2AuthenticationToken) authentication;
                    SocialProvider provider = "google".equals(oauth.getAuthorizedClientRegistrationId())
                        ? SocialProvider.GOOGLE : SocialProvider.FACEBOOK;
                    var principal = oauth.getPrincipal();
                    Optional<String> email = Optional.ofNullable(principal.<String>getAttribute("email"));
                    if (principal instanceof OidcUser oidc && !Boolean.TRUE.equals(oidc.getEmailVerified())) {
                        email = Optional.empty();
                    }
                    var session = request.getSession();
                    request.changeSessionId();
                    session.setMaxInactiveInterval((int) TICKET_LIFETIME.toSeconds());
                    session.setAttribute(SocialLoginTicket.SESSION_ATTRIBUTE, new SocialLoginTicket(provider,
                        principal.getName(), email, Optional.ofNullable(principal.getAttribute("name")),
                        clock.instant().plus(TICKET_LIFETIME), new AtomicBoolean()));
                    redirectToApp(response, "/?social=complete");
                })
                .failureHandler((request, response, failure) -> {
                    RequestLogging.recordFailure(request, failure);
                    redirectToApp(response, "/?social=failed");
                }))
            .build();
    }

    private static void redirectToApp(HttpServletResponse response, String location) {
        response.setStatus(HttpServletResponse.SC_FOUND);
        response.setHeader("Location", location);
    }

    private static OAuth2AuthorizedClientRepository ephemeralAuthorizedClients() {
        // The application only needs the authenticated identity from the callback.
        return new OAuth2AuthorizedClientRepository() {
            @Override
            public <T extends OAuth2AuthorizedClient> T loadAuthorizedClient(String id, Authentication principal,
                                                                            HttpServletRequest request) {
                return null;
            }

            @Override
            public void saveAuthorizedClient(OAuth2AuthorizedClient client, Authentication principal,
                                             HttpServletRequest request, HttpServletResponse response) {}

            @Override
            public void removeAuthorizedClient(String id, Authentication principal, HttpServletRequest request,
                                               HttpServletResponse response) {}
        };
    }
}

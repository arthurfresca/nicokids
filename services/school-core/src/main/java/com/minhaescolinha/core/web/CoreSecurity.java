package com.minhaescolinha.core.web;

import com.minhaescolinha.core.application.services.AuthenticationService;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.AccessDeniedHandlerImpl;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.web.filter.OncePerRequestFilter;

@Configuration(proxyBeanMethods = false)
class CoreSecurity {
    @Bean
    SecurityFilterChain security(HttpSecurity http, AuthenticationService auth) throws Exception {
        var accessDenied = new AccessDeniedHandlerImpl();
        return http
            // Only an explicit bearer token authenticates a request.
            .csrf(csrf -> csrf.disable())
            .sessionManagement(sessions -> sessions.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .exceptionHandling(errors -> errors.authenticationEntryPoint((request, response, exception) -> {
                RequestLogging.recordFailure(request, exception);
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            }).accessDeniedHandler((request, response, exception) -> {
                RequestLogging.recordFailure(request, exception);
                accessDenied.handle(request, response, exception);
            }))
            .authorizeHttpRequests(routes -> routes
                .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                .requestMatchers(HttpMethod.GET, "/v1/social/providers", "/actuator/health", "/openapi.yaml", "/swagger-ui.html",
                    "/swagger-ui/**", "/v3/api-docs/swagger-config").permitAll()
                .requestMatchers(HttpMethod.POST, "/v1/session", "/v1/session/temporary-password", "/v1/registration", "/v1/invitations/accept", "/v1/social/exchange").permitAll()
                .requestMatchers("/v1/**").authenticated()
                .anyRequest().denyAll())
            .addFilterBefore(new BearerFilter(auth), AnonymousAuthenticationFilter.class)
            .build();
    }

    private static class BearerFilter extends OncePerRequestFilter {
        private final AuthenticationService auth;

        BearerFilter(AuthenticationService auth) {
            this.auth = auth;
        }

        @Override
        protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                FilterChain chain) throws IOException, ServletException {
            String header = request.getHeader("Authorization");
            if (header != null && header.startsWith("Bearer ")) {
                String token = header.substring(7);
                auth.authenticate(token).ifPresent(actor -> {
                    var context = SecurityContextHolder.createEmptyContext();
                    context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(actor, token, List.of()));
                    SecurityContextHolder.setContext(context);
                });
            }
            chain.doFilter(request, response);
        }
    }
}

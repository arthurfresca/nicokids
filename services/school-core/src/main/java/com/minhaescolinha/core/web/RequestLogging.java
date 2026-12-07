package com.minhaescolinha.core.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;
import org.springframework.web.servlet.HandlerMapping;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration(proxyBeanMethods = false)
class RequestLogging implements WebMvcConfigurer {
    private static final Logger LOG = LoggerFactory.getLogger(RequestLogging.class);
    private static final String FAILURE = RequestLogging.class.getName() + ".failure";

    @Bean
    FilterRegistrationBean<OncePerRequestFilter> requestLogFilter() {
        var registration = new FilterRegistrationBean<OncePerRequestFilter>(new AccessLogFilter());
        registration.setOrder(Ordered.HIGHEST_PRECEDENCE);
        return registration;
    }

    @Override
    public void extendHandlerExceptionResolvers(List<HandlerExceptionResolver> resolvers) {
        resolvers.addFirst((request, response, handler, exception) -> {
            recordFailure(request, exception);
            return null;
        });
    }

    static void recordFailure(HttpServletRequest request, Throwable failure) {
        request.setAttribute(FAILURE, failure);
    }

    private static String safeStackTrace(Throwable failure) {
        var seen = Collections.newSetFromMap(new IdentityHashMap<Throwable, Boolean>());
        var trace = new StringBuilder();
        for (Throwable cause = failure; cause != null && seen.add(cause); cause = cause.getCause()) {
            if (!trace.isEmpty()) trace.append("\nCaused by: ");
            // Exception messages can include rejected input or database values.
            trace.append(cause.getClass().getName());
            for (StackTraceElement frame : cause.getStackTrace()) trace.append("\n\tat ").append(frame);
        }
        return trace.toString();
    }

    private static class AccessLogFilter extends OncePerRequestFilter {
        @Override
        protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                        FilterChain chain) throws ServletException, IOException {
            long started = System.nanoTime();
            boolean escaped = false;
            try {
                chain.doFilter(request, response);
            } catch (ServletException | IOException | RuntimeException | Error exception) {
                escaped = true;
                recordFailure(request, exception);
                throw exception;
            } finally {
                int status = escaped && response.getStatus() < 400 ? 500 : response.getStatus();
                Object pattern = request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);
                String route = pattern == null ? "(outside MVC)" : pattern.toString();
                String requestId = UUID.randomUUID().toString();
                long elapsed = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - started);
                LOG.info("HTTP requestId={} method={} route={} status={} durationMs={}",
                    requestId, request.getMethod(), route, status, elapsed);
                Throwable failure = (Throwable) request.getAttribute(FAILURE);
                if (status >= 500) {
                    LOG.error("HTTP failure requestId={} status={}\n{}", requestId, status, formatFailure(failure));
                } else if (status >= 400 || failure != null) {
                    LOG.warn("HTTP failure requestId={} status={}\n{}", requestId, status, formatFailure(failure));
                }
            }
        }

        private static String formatFailure(Throwable failure) {
            return failure == null ? "No exception was thrown" : safeStackTrace(failure);
        }
    }
}

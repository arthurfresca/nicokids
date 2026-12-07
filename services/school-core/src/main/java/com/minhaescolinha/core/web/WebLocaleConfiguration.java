package com.minhaescolinha.core.web;

import java.util.List;
import java.util.Locale;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.LocaleResolver;
import org.springframework.web.servlet.i18n.AcceptHeaderLocaleResolver;

@Configuration(proxyBeanMethods = false)
class WebLocaleConfiguration {
    @Bean
    LocaleResolver localeResolver() {
        Locale portuguese = Locale.forLanguageTag("pt-BR");
        var resolver = new AcceptHeaderLocaleResolver();
        resolver.setDefaultLocale(portuguese);
        resolver.setSupportedLocales(List.of(portuguese, Locale.forLanguageTag("pt"), Locale.ENGLISH));
        return resolver;
    }
}

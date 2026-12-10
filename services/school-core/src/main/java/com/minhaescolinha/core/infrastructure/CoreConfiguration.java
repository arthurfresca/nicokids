package com.minhaescolinha.core.infrastructure;

import com.minhaescolinha.core.application.repositories.AuthenticationRepository;
import com.minhaescolinha.core.application.repositories.ClassroomRepository;
import com.minhaescolinha.core.application.repositories.InvitationRepository;
import com.minhaescolinha.core.application.repositories.MembershipRepository;
import com.minhaescolinha.core.application.repositories.SchoolRepository;
import com.minhaescolinha.core.application.repositories.SocialIdentityRepository;
import com.minhaescolinha.core.application.repositories.StudentRepository;
import com.minhaescolinha.core.application.repositories.UserRepository;
import com.minhaescolinha.core.application.services.AccountService;
import com.minhaescolinha.core.application.services.AuthenticationService;
import com.minhaescolinha.core.application.services.ClassroomService;
import com.minhaescolinha.core.application.services.InvitationService;
import com.minhaescolinha.core.application.services.MembershipService;
import com.minhaescolinha.core.application.services.PasswordHasher;
import com.minhaescolinha.core.application.services.SchoolAccess;
import com.minhaescolinha.core.application.services.SchoolService;
import com.minhaescolinha.core.application.repositories.LocationCatalog;
import com.minhaescolinha.core.application.services.StudentService;
import java.time.Clock;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

@Configuration(proxyBeanMethods = false)
class CoreConfiguration {
    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }

    @Bean
    PasswordHasher passwordHasher() {
        BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(12);
        return new PasswordHasher() {
            @Override
            public String hash(String rawPassword) {
                return encoder.encode(rawPassword);
            }

            @Override
            public boolean matches(String rawPassword, String hash) {
                return encoder.matches(rawPassword, hash);
            }
        };
    }

    @Bean
    AuthenticationService authenticationService(AuthenticationRepository auth, UserRepository users,
            SocialIdentityRepository identities, PasswordHasher passwords, Clock clock) {
        return new AuthenticationService(auth, users, identities, passwords, clock);
    }

    @Bean
    AccountService accountService(UserRepository users, MembershipRepository memberships,
            AuthenticationRepository auth, PasswordHasher passwords) {
        return new AccountService(users, memberships, auth, passwords);
    }

    @Bean
    SchoolAccess schoolAccess(SchoolRepository schools, MembershipRepository memberships, AuthenticationRepository auth) {
        return new SchoolAccess(schools, memberships, auth);
    }

    @Bean
    SchoolService schoolService(SchoolRepository schools, SchoolAccess access, MembershipRepository memberships,
                                UserRepository users, AccountService accounts, Clock clock, LocationCatalog locations) {
        return new SchoolService(schools, access, memberships, users, accounts, clock, locations);
    }

    @Bean
    MembershipService membershipService(MembershipRepository memberships, UserRepository users,
            SchoolAccess access, Clock clock) {
        return new MembershipService(memberships, users, access, clock);
    }

    @Bean
    ClassroomService classroomService(ClassroomRepository classrooms, SchoolAccess access) {
        return new ClassroomService(classrooms, access);
    }

    @Bean
    StudentService studentService(StudentRepository students, ClassroomRepository classrooms, SchoolAccess access) {
        return new StudentService(students, classrooms, access);
    }

    @Bean
    InvitationService invitationService(InvitationRepository invitations, SchoolAccess access,
                                        UserRepository users, AccountService accounts, MembershipService memberships,
                                        Clock clock, @Value("${core.invitation-lifetime:P7D}") Duration lifetime) {
        return new InvitationService(invitations, access, users, accounts, memberships, clock, lifetime);
    }

    @Bean
    ApplicationRunner initialAdmin(AuthenticationService auth, Environment environment) {
        return args -> auth.bootstrap(environment.getProperty("CORE_BOOTSTRAP_EMAIL", ""),
            environment.getProperty("CORE_BOOTSTRAP_PASSWORD", ""));
    }
}

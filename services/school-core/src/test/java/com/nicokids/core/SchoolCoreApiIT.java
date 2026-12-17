package com.nicokids.core;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.nicokids.core.domain.SocialProvider;
import com.nicokids.core.web.SocialLoginTicket;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicBoolean;
import org.springframework.mock.web.MockHttpSession;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest(properties = {
    "CORE_BOOTSTRAP_EMAIL=admin@example.test",
    "CORE_BOOTSTRAP_PASSWORD=example-password",
    "core.social.enabled=true",
    "core.social.google.client-id=test-google",
    "core.social.google.client-secret=test-google-secret",
    "core.social.facebook.client-id=test-facebook",
    "core.social.facebook.client-secret=test-facebook-secret"
})
@AutoConfigureMockMvc
@Testcontainers
class SchoolCoreApiIT {
    @Container
    static final PostgreSQLContainer<?> DATABASE = new PostgreSQLContainer<>("postgres:17-alpine");

    private static final String PASSWORD = "example-password";
    private static final String SCHOOLS = "/v1/schools";
    private static final String SESSION = "/v1/session";
    private static final String USERS = "/v1/users";
    private static final String CLASSROOM = """
        {"name":"Blue Room","schoolYear":2026,"capacity":null,"active":true}
        """;

    @DynamicPropertySource
    static void databaseProperties(DynamicPropertyRegistry properties) {
        properties.add("spring.datasource.url", DATABASE::getJdbcUrl);
        properties.add("spring.datasource.username", DATABASE::getUsername);
        properties.add("spring.datasource.password", DATABASE::getPassword);
    }

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    private String admin;
    private final Map<String, String> fixtureOwners = new HashMap<>();

    @BeforeEach
    void signIn() throws Exception {
        admin = login("admin@example.test");
    }

    @Test
    void authenticatesAndRevokesBearerSessions() throws Exception {
        mvc.perform(get(USERS)).andExpect(status().isUnauthorized());
        request(post(SESSION), null, """
            {"email":"admin@example.test","password":"invalid-password"}
            """).andExpect(status().isUnauthorized());
        request(get(SESSION), admin, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.platformAdmin").value(true));
        request(delete(SESSION), admin, null).andExpect(status().isNoContent());
        request(get(SESSION), admin, null).andExpect(status().isUnauthorized());
    }

    @Test
    void validatesRequiredFieldsAndAcceptsNullOptionalFields() throws Exception {
        String school = school("validation");
        String classrooms = school + "/classrooms";
        request(post(classrooms), admin, """
            {"name":"Blue Room","schoolYear":2026}
            """).andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").exists());
        request(post(classrooms), admin, """
            {"name":"Blue Room","schoolYear":2026,"capacity":0,"active":true}
            """).andExpect(status().isBadRequest());
        request(post(classrooms), admin, CLASSROOM).andExpect(status().isCreated());
        request(post(classrooms), admin, CLASSROOM.replace("Blue Room", "blue room"))
            .andExpect(status().isConflict());
        request(get(classrooms), admin, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void restrictsSchoolAdministrationToTheMembershipSchool() throws Exception {
        String ownSchool = school("own-school");
        String otherSchool = school("other-school");
        user("school-admin@example.test");
        user("teacher@example.test");
        member(ownSchool, "school-admin@example.test", "SCHOOL_ADMIN");
        member(ownSchool, "teacher@example.test", "TEACHER");

        String manager = login("school-admin@example.test");
        String teacher = login("teacher@example.test");
        String classroom = createdId(request(post(ownSchool + "/classrooms"), manager, CLASSROOM));

        request(post(otherSchool + "/classrooms"), manager, CLASSROOM).andExpect(status().isNotFound());
        request(get(otherSchool + "/classrooms/" + classroom), admin, null).andExpect(status().isNotFound());
        request(get(ownSchool + "/classrooms"), teacher, null).andExpect(status().isNotFound());
        request(post(ownSchool + "/memberships"), manager, membershipBody("teacher@example.test", "SCHOOL_ADMIN"))
            .andExpect(status().isForbidden());
        request(put(ownSchool), manager, schoolBody("own-school", false)).andExpect(status().isForbidden());
        request(get(ownSchool), manager, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.active").value(true));
    }

    @Test
    void blocksUserDeactivationUntilMembershipIsRevokedAndReusesMembershipId() throws Exception {
        String school = school("membership-life");
        String email = "guardian@example.test";
        String user = USERS + "/" + user(email);
        String membership = member(school, email, "GUARDIAN");
        String record = school + "/memberships/" + membership;

        request(delete(user), admin, null).andExpect(status().isConflict());
        request(post(school + "/memberships"), admin, membershipBody(email, "GUARDIAN"))
            .andExpect(status().isConflict());
        request(delete(record), admin, null).andExpect(status().isNoContent());
        assertThat(member(school, email, "GUARDIAN")).isEqualTo(membership);

        String token = login(email);
        request(delete(record), admin, null).andExpect(status().isNoContent());
        request(delete(user), admin, null).andExpect(status().isNoContent());
        request(get(SESSION), token, null).andExpect(status().isUnauthorized());
        request(get(user), admin, null).andExpect(status().isOk()).andExpect(jsonPath("$.active").value(false));
    }

    @Test
    void conflictingAccountUpdateKeepsExistingSessionAndSuccessfulEmailChangeRevokesIt() throws Exception {
        String original = "account-original@example.test";
        String taken = "account-taken@example.test";
        String replacement = "account-replacement@example.test";
        String account = USERS + "/" + user(original);
        user(taken);
        String token = login(original);
        String update = """
            {"email":"%s","displayName":"Updated User","active":true}
            """;

        request(put(account), admin, update.formatted(taken)).andExpect(status().isConflict());
        request(get(SESSION), token, null).andExpect(status().isOk());
        request(get(account), token, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value(original));
        request(put(account), admin, update.formatted(replacement)).andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value(replacement));
        request(get(SESSION), token, null).andExpect(status().isUnauthorized());
        assertThat(login(replacement)).isNotBlank();
    }

    @Test
    void inactiveSchoolKeepsClassroomManagementAvailable() throws Exception {
        String school = school("inactive-school");
        String email = "inactive-school-admin@example.test";
        user(email);
        member(school, email, "SCHOOL_ADMIN");
        String manager = login(email);

        request(delete(school), admin, null).andExpect(status().isNoContent());
        request(get(school), manager, null).andExpect(status().isOk());
        request(post(school + "/classrooms"), manager, CLASSROOM).andExpect(status().isCreated());
        request(get(school), admin, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.active").value(false));
    }

    @Test
    void concurrentRevocationsCannotRemoveBothSchoolAdmins() throws Exception {
        String school = school("concurrent-revocation");
        user("first-admin@example.test");
        user("second-admin@example.test");
        String first = school + "/memberships/" + member(school, "first-admin@example.test", "SCHOOL_ADMIN");
        String second = school + "/memberships/" + member(school, "second-admin@example.test", "SCHOOL_ADMIN");
        assertThat(runTogether(
            () -> request(delete(first), admin, null).andReturn().getResponse().getStatus(),
            () -> request(delete(second), admin, null).andReturn().getResponse().getStatus()))
            .containsExactlyInAnyOrder(204, 409);

        JsonNode records = body(request(get(school + "/memberships"), admin, null).andExpect(status().isOk()));
        int active = 0;
        for (JsonNode record : records) {
            if (record.path("revokedAt").isNull() || record.path("revokedAt").isMissingNode()) {
                active++;
            }
        }
        assertThat(active).isEqualTo(1);
    }

    @Test
    void schoolListsAndProfileUpdatesRespectSchoolScope() throws Exception {
        String ownSchool = school("profile-own");
        String otherSchool = school("profile-other");
        String email = "profile-admin@example.test";
        user(email);
        member(ownSchool, email, "SCHOOL_ADMIN");
        String manager = login(email);
        String profile = """
            {"name":"Updated School","slug":"profile-own","timezone":"America/Sao_Paulo",
             "locale":"pt-BR","email":"SCHOOL@EXAMPLE.TEST","phone":"1234","cnpj":"12345678000199","active":true}
            """;

        request(get(SCHOOLS), manager, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].slug").value("profile-own"));
        request(get(SCHOOLS), admin, null).andExpect(status().isOk())
            .andExpect(jsonPath("$[?(@.slug == 'profile-other')]").isNotEmpty());
        request(put(otherSchool), manager, profile).andExpect(status().isNotFound());
        request(put(ownSchool), manager, profile.replace("America/Sao_Paulo", "Invalid/Zone"))
            .andExpect(status().isBadRequest());
        request(put(ownSchool), manager, profile).andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value("school@example.test"));
        request(get(ownSchool), manager, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.name").value("Updated School"))
            .andExpect(jsonPath("$.phone").value("1234"))
            .andExpect(jsonPath("$.cnpj").value("12345678000199"));
        request(post(SCHOOLS), admin, withSchoolOwner(schoolCreateBody("profile-own"), "admin@example.test", "Platform Admin")).andExpect(status().isConflict());
        request(delete(ownSchool), manager, null).andExpect(status().isForbidden());
    }

    @Test
    void classroomUpdatesAndDeactivationPersistAndNameCanRepeatInAnotherYear() throws Exception {
        String school = school("classroom-lifecycle");
        String classrooms = school + "/classrooms";
        String classroom = classrooms + "/" + createdId(request(post(classrooms), admin, CLASSROOM));

        request(post(classrooms), admin, CLASSROOM.replace("2026", "2027")).andExpect(status().isCreated());
        request(put(classroom), admin, CLASSROOM.replace("2026", "1899")).andExpect(status().isBadRequest());
        request(put(classroom), admin, CLASSROOM.replace("null", "25")).andExpect(status().isOk())
            .andExpect(jsonPath("$.capacity").value(25));
        request(get(classroom), admin, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.capacity").value(25));
        request(delete(classroom), admin, null).andExpect(status().isNoContent());
        request(get(classroom), admin, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.active").value(false));
    }

    @Test
    void membershipUpdatesRespectRoleAndSchoolAndRequireAnActiveUser() throws Exception {
        String school = school("membership-update");
        String other = school("membership-update-other");
        String managerEmail = "membership-manager@example.test";
        String memberEmail = "membership-updated@example.test";
        user(managerEmail);
        String user = USERS + "/" + user(memberEmail);
        String managerId = member(school, managerEmail, "SCHOOL_ADMIN");
        String memberId = member(school, memberEmail, "TEACHER");
        String membership = school + "/memberships/" + memberId;
        String manager = login(managerEmail);
        String guardian = """
            {"role":"GUARDIAN","active":true}
            """;

        request(get(other + "/memberships/" + memberId), admin, null).andExpect(status().isNotFound());
        request(put(school + "/memberships/" + managerId), manager, guardian).andExpect(status().isConflict());
        request(put(school + "/memberships/" + managerId), admin, guardian).andExpect(status().isConflict());
        request(put(membership), manager, guardian).andExpect(status().isOk())
            .andExpect(jsonPath("$.role").value("GUARDIAN"))
            .andExpect(jsonPath("$.email").value(memberEmail));
        request(put(membership), manager, guardian.replace("true", "false")).andExpect(status().isOk())
            .andExpect(jsonPath("$.revokedAt").isNotEmpty());
        request(delete(user), admin, null).andExpect(status().isNoContent());
        request(put(membership), manager, guardian).andExpect(status().isConflict());
        request(post(school + "/memberships"), admin, membershipBody(memberEmail, "TEACHER"))
            .andExpect(status().isNotFound());
    }

    @Test
    void accountsEnforcePlatformPrivilegesAndUniqueNormalizedEmails() throws Exception {
        String email = "permissions-user@example.test";
        String account = USERS + "/" + user(email);
        String other = USERS + "/" + user("permissions-other@example.test");
        String token = login(email);
        String create = """
            {"email":"PERMISSIONS-USER@EXAMPLE.TEST","displayName":"Test User","password":"%s","active":true}
            """.formatted(PASSWORD);

        request(get(USERS), admin, null).andExpect(status().isOk())
            .andExpect(jsonPath("$[?(@.email == 'permissions-user@example.test')]").isNotEmpty());
        request(get(USERS), token, null).andExpect(status().isForbidden());
        request(get(account), token, null).andExpect(status().isOk()).andExpect(jsonPath("$.email").value(email));
        request(get(other), token, null).andExpect(status().isForbidden());
        request(post(USERS), token, create).andExpect(status().isForbidden());
        request(post(USERS), admin, create).andExpect(status().isConflict());
        String platformId = body(request(get(SESSION), admin, null).andExpect(status().isOk()))
            .required("id").asText();
        request(delete(USERS + "/" + platformId), admin, null).andExpect(status().isConflict());
    }

    @Test
    void passwordChangeRevokesExistingSessionsAndRequiresNewPassword() throws Exception {
        String email = "password-change@example.test";
        String account = USERS + "/" + user(email);
        String token = login(email);
        String update = """
            {"email":"password-change@example.test","displayName":"Test User",
             "active":true,"password":"replacement-password"}
            """;
        request(put(account), admin, update).andExpect(status().isOk());
        request(get(SESSION), token, null).andExpect(status().isUnauthorized());
        request(post(SESSION), null, """
            {"email":"password-change@example.test","password":"example-password"}
            """).andExpect(status().isUnauthorized());
        request(post(SESSION), null, """
            {"email":"PASSWORD-CHANGE@EXAMPLE.TEST","password":"replacement-password"}
            """).andExpect(status().isOk()).andExpect(jsonPath("$.token").isNotEmpty());
    }

    @Test
    void expiresSessionsAtTheirRecordedDeadline() throws Exception {
        String email = "expired-session@example.test";
        String userId = user(email);
        String token = login(email);
        request(get(SESSION), token, null).andExpect(status().isOk());

        jdbc.update("update login_sessions set expires_at = now() - interval '1 minute' where user_id = ?",
            UUID.fromString(userId));

        request(get(SESSION), token, null).andExpect(status().isUnauthorized());
        request(get(SESSION), login(email), null).andExpect(status().isOk());
    }

    @Test
    void acceptsOptionalIdentityFieldsAndRejectsMalformedOnes() throws Exception {
        String profile = """
            {"email":"identity-fields@example.test","displayName":"Sample User","active":true,
             "password":"example-password","phone":"   ","cpf":"12345678901"}
            """;
        request(post(USERS), admin, profile.replace("12345678901", "123"))
            .andExpect(status().isBadRequest());
        String id = createdId(request(post(USERS), admin, profile));
        request(get(USERS + "/" + id), admin, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.cpf").value("12345678901"))
            .andExpect(jsonPath("$.phone").doesNotExist());

        String schoolProfile = """
            {"name":"School","slug":"identity-fields","timezone":"UTC","locale":"pt-BR",
             "cnpj":"ABCDEF12345699"}
            """;
        request(post(SCHOOLS), admin, schoolProfile.replace("ABCDEF12345699", "bad"))
            .andExpect(status().isBadRequest());
        request(post(SCHOOLS), admin, withSchoolOwner(schoolProfile, "admin@example.test", "Platform Admin")).andExpect(status().isCreated())
            .andExpect(jsonPath("$.cnpj").value("ABCDEF12345699"));
    }

    @Test
    void rejectsMissingMandatoryFieldsWithoutCreatingRecords() throws Exception {
        String school = school("mandatory-fields");
        String email = "mandatory-membership@example.test";
        user(email);

        request(post(SESSION), null, """
            {"email":"admin@example.test"}
            """).andExpect(status().isBadRequest());
        request(post(SCHOOLS), admin, """
            {"name":"School","timezone":"UTC","locale":"pt-BR"}
            """).andExpect(status().isBadRequest());
        request(post(USERS), admin, """
            {"email":"incomplete@example.test","displayName":"Incomplete","active":true}
            """).andExpect(status().isBadRequest());
        request(post(school + "/memberships"), admin, """
            {"email":"mandatory-membership@example.test","role":null}
            """).andExpect(status().isBadRequest());
        request(get(school + "/memberships"), admin, null).andExpect(status().isOk())
            .andExpect(jsonPath("$[?(@.role != 'SCHOOL_ADMIN')]").isEmpty());
    }

    @Test
    void teacherAndGuardianCannotUseAnySchoolManagementWrite() throws Exception {
        String school = school("non-manager-permissions");
        String classroom = school + "/classrooms/" + createdId(request(post(school + "/classrooms"), admin, CLASSROOM));
        String teacherEmail = "matrix-teacher@example.test";
        String guardianEmail = "matrix-guardian@example.test";
        user(teacherEmail);
        user(guardianEmail);
        String membership = school + "/memberships/" + member(school, teacherEmail, "TEACHER");
        member(school, guardianEmail, "GUARDIAN");

        for (String email : List.of(teacherEmail, guardianEmail)) {
            String token = login(email);
            request(get(SCHOOLS), token, null).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
            request(get(school), token, null).andExpect(status().isNotFound());
            request(put(school), token, schoolBody("non-manager-permissions", true)).andExpect(status().isNotFound());
            request(get(school + "/classrooms"), token, null).andExpect(status().isNotFound());
            request(get(classroom), token, null).andExpect(status().isNotFound());
            request(post(school + "/classrooms"), token, CLASSROOM).andExpect(status().isNotFound());
            request(put(classroom), token, CLASSROOM).andExpect(status().isNotFound());
            request(delete(classroom), token, null).andExpect(status().isNotFound());
            request(get(school + "/memberships"), token, null).andExpect(status().isNotFound());
            request(get(membership), token, null).andExpect(status().isNotFound());
            request(post(school + "/memberships"), token, membershipBody(email, "TEACHER"))
                .andExpect(status().isNotFound());
            request(put(membership), token, """
                {"role":"TEACHER","active":false}
                """).andExpect(status().isNotFound());
            request(delete(membership), token, null).andExpect(status().isNotFound());
        }

        request(get(classroom), admin, null).andExpect(jsonPath("$.active").value(true));
        request(get(membership), admin, null).andExpect(jsonPath("$.revokedAt").doesNotExist());
    }

    @Test
    void rejectsForeignChildIdsEvenWhenActorAdministersBothSchools() throws Exception {
        String origin = school("foreign-child-origin");
        String destination = school("foreign-child-destination");
        String email = "foreign-child-manager@example.test";
        user(email);
        member(origin, email, "SCHOOL_ADMIN");
        member(destination, email, "SCHOOL_ADMIN");
        String teacher = "foreign-child-teacher@example.test";
        user(teacher);
        String classroomId = createdId(request(post(origin + "/classrooms"), admin, CLASSROOM));
        String membershipId = member(origin, teacher, "TEACHER");
        String foreignClassroom = destination + "/classrooms/" + classroomId;
        String foreignMembership = destination + "/memberships/" + membershipId;
        String token = login(email);

        request(put(foreignClassroom), token, CLASSROOM.replace("Blue", "Red")).andExpect(status().isNotFound());
        request(delete(foreignClassroom), token, null).andExpect(status().isNotFound());
        request(put(foreignMembership), token, """
            {"role":"GUARDIAN","active":false}
            """).andExpect(status().isNotFound());
        request(delete(foreignMembership), token, null).andExpect(status().isNotFound());
        request(get(origin + "/classrooms/" + classroomId), token, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.active").value(true)).andExpect(jsonPath("$.name").value("Blue Room"));
        request(get(origin + "/memberships/" + membershipId), token, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.role").value("TEACHER")).andExpect(jsonPath("$.revokedAt").doesNotExist());
    }

    @Test
    void revokingOneSchoolAdminMembershipImmediatelyNarrowsAnExistingSession() throws Exception {
        String first = school("revoked-manager-first");
        String second = school("revoked-manager-second");
        String email = "revoked-manager@example.test";
        String replacement = "replacement-manager@example.test";
        user(email);
        user(replacement);
        String membership = first + "/memberships/" + member(first, email, "SCHOOL_ADMIN");
        member(first, replacement, "SCHOOL_ADMIN");
        member(second, email, "SCHOOL_ADMIN");
        String token = login(email);

        request(get(first), token, null).andExpect(status().isOk());
        request(delete(membership), token, null).andExpect(status().isNoContent());
        request(get(SESSION), token, null).andExpect(status().isOk());
        request(get(first), token, null).andExpect(status().isNotFound());
        request(get(second), token, null).andExpect(status().isOk());
        request(get(SCHOOLS), token, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].slug").value("revoked-manager-second"));
    }

    @Test
    void duplicateConcurrentMembershipCreatesPersistOnlyOneGrant() throws Exception {
        String memberships = school("concurrent-duplicate-membership") + "/memberships";
        String email = "concurrent-duplicate@example.test";
        user(email);
        Callable<Integer> create = () -> request(post(memberships), admin, membershipBody(email, "TEACHER"))
            .andReturn().getResponse().getStatus();

        assertThat(runTogether(create, create)).containsExactlyInAnyOrder(201, 409);
        request(get(memberships), admin, null).andExpect(status().isOk())
            .andExpect(jsonPath("$[?(@.role == 'TEACHER')].email").value(org.hamcrest.Matchers.contains(email)))
            .andExpect(jsonPath("$[?(@.role == 'TEACHER' && @.revokedAt != null)]").isEmpty());
    }

    @Test
    void concurrentGrantAndDeactivationNeverLeaveAnActiveGrantForAnInactiveUser() throws Exception {
        String memberships = school("concurrent-grant-deactivation") + "/memberships";
        String email = "concurrent-deactivate@example.test";
        String account = USERS + "/" + user(email);
        int[] results = runTogether(
            () -> request(post(memberships), admin, membershipBody(email, "GUARDIAN"))
                .andReturn().getResponse().getStatus(),
            () -> request(delete(account), admin, null).andReturn().getResponse().getStatus());

        boolean granted = results[0] == 201;
        assertThat(results).containsExactly(granted ? 201 : 404, granted ? 409 : 204);
        request(get(account), admin, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.active").value(granted));
        JsonNode membershipsAfterRace = body(request(get(memberships), admin, null).andExpect(status().isOk()));
        assertThat(membershipsAfterRace.findValuesAsText("role")).containsExactlyInAnyOrderElementsOf(
            granted ? List.of("SCHOOL_ADMIN", "GUARDIAN") : List.of("SCHOOL_ADMIN"));
    }

    @Test
    void concurrentClassroomCreatesRespectCaseInsensitiveUniqueness() throws Exception {
        String classrooms = school("concurrent-classroom") + "/classrooms";
        int[] results = runTogether(
            () -> request(post(classrooms), admin, CLASSROOM).andReturn().getResponse().getStatus(),
            () -> request(post(classrooms), admin, CLASSROOM.replace("Blue Room", "BLUE ROOM"))
                .andReturn().getResponse().getStatus());

        assertThat(results).containsExactlyInAnyOrder(201, 409);
        request(get(classrooms), admin, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1));
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    void schoolAdminCanManageStudentsInvitationsAndMembershipsWithoutModuleActivation(boolean deactivate) throws Exception {
        String slug = deactivate ? "manage-inactive" : "manage-pending";
        String ownerEmail = slug + "-owner@example.test";
        String guestEmail = slug + "-guest@example.test";
        user(ownerEmail);
        user(guestEmail);
        String owner = login(ownerEmail);
        String school = SCHOOLS + "/" + createdId(request(post(SCHOOLS), owner, schoolCreateBody(slug)));
        if (deactivate) request(delete(school), admin, null).andExpect(status().isNoContent());
        String students = school + "/students";
        String invitations = school + "/invitations";
        String student = createdId(request(post(students), owner, """
            {"name":"Student Example","active":true}
            """));
        request(delete(students + "/" + student), owner, null).andExpect(status().isNoContent());

        JsonNode invite = body(request(post(invitations), owner, membershipBody(guestEmail, "GUARDIAN"))
            .andExpect(status().isCreated()));
        String guest = login(guestEmail);
        String membership = body(request(post("/v1/invitations/accept"), guest, """
            {"token":"%s"}
            """.formatted(invite.required("token").asText())).andExpect(status().isOk())).required("id").asText();
        request(get("/v1/session/memberships"), guest, null).andExpect(status().isOk())
            .andExpect(jsonPath("$[0].role").value("GUARDIAN"))
            .andExpect(jsonPath("$[0].schoolActive").value(false));
        request(delete(school + "/memberships/" + membership), owner, null).andExpect(status().isNoContent());

        JsonNode pending = body(request(post(invitations), owner, membershipBody(guestEmail, "TEACHER"))
            .andExpect(status().isCreated()));
        request(delete(invitations + "/" + pending.required("invitation").required("id").asText()), owner, null)
            .andExpect(status().isNoContent());
    }

    @Test
    void banningStopsSchoolOperationsAndUnbanningDoesNotActivateModules() throws Exception {
        String school = school("banned-school");
        String ownerEmail = "banned-school-owner@example.test";
        String teacherEmail = "banned-school-teacher@example.test";
        user(ownerEmail);
        user(teacherEmail);
        String ownerId = member(school, ownerEmail, "SCHOOL_ADMIN");
        String owner = login(ownerEmail);
        String teacher = login(teacherEmail);
        String invites = school + "/invitations";
        JsonNode invite = body(request(post(invites), owner, membershipBody(teacherEmail, "TEACHER"))
            .andExpect(status().isCreated()));
        String inviteId = invite.required("invitation").required("id").asText();
        String ban = """
            {"banned":true}
            """;
        String studentBody = """
            {"name":"Before Ban","active":true}
            """;
        String student = school + "/students/" + createdId(request(post(school + "/students"), owner, studentBody));

        request(put(school + "/ban"), owner, ban).andExpect(status().isForbidden());
        request(put(school + "/ban"), admin, ban).andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("BANNED")).andExpect(jsonPath("$.active").value(false));
        request(get(school), owner, null).andExpect(status().isNotFound());
        request(get("/v1/session/memberships"), owner, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(0));
        request(get(school), admin, null).andExpect(status().isOk());
        request(put(school), admin, schoolBody("banned-school", true)).andExpect(status().isForbidden());
        request(delete(school), admin, null).andExpect(status().isForbidden());
        request(get(student), admin, null).andExpect(status().isForbidden());
        request(put(student), admin, studentBody).andExpect(status().isForbidden());
        request(delete(student), owner, null).andExpect(status().isNotFound());
        request(delete(school + "/memberships/" + ownerId), admin, null).andExpect(status().isForbidden());
        request(post(invites), admin, membershipBody(teacherEmail, "TEACHER")).andExpect(status().isForbidden());
        request(delete(invites + "/" + inviteId), admin, null).andExpect(status().isForbidden());
        request(post("/v1/invitations/accept"), teacher, """
            {"token":"%s"}
            """.formatted(invite.required("token").asText())).andExpect(status().isForbidden());

        request(put(school + "/ban"), admin, ban.replace("true", "false")).andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("INACTIVE")).andExpect(jsonPath("$.active").value(false));
        request(get(student), owner, null).andExpect(status().isOk());
        request(delete(school + "/memberships/" + ownerId), owner, null).andExpect(status().isConflict());
    }

    @Test
    void supportsMultipleRolesPerSchoolAndMultipleSchoolsPerUser() throws Exception {
        String first = school("multiple-roles-first");
        String second = school("multiple-roles-second");
        String email = "multiple-roles@example.test";
        String account = USERS + "/" + user(email);
        String teacher = first + "/memberships/" + member(first, email, "TEACHER");
        String guardian = first + "/memberships/" + member(first, email, "GUARDIAN");
        String other = second + "/memberships/" + member(second, email, "GUARDIAN");
        String guardRole = """
            {"role":"GUARDIAN","active":true}
            """;

        request(put(teacher), admin, guardRole).andExpect(status().isConflict());
        request(get(teacher), admin, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.role").value("TEACHER"));
        request(delete(teacher), admin, null).andExpect(status().isNoContent());
        request(delete(guardian), admin, null).andExpect(status().isNoContent());
        request(delete(account), admin, null).andExpect(status().isConflict());
        request(delete(other), admin, null).andExpect(status().isNoContent());
        request(delete(account), admin, null).andExpect(status().isNoContent());
    }

    @ParameterizedTest(name = "{0} rejects a missing or null {1}")
    @MethodSource("requiredCreateFields")
    void rejectsEachMissingOrNullCreateField(String path, String field, String validBody) throws Exception {
        var input = (ObjectNode) json.readTree(validBody);
        input.remove(field);
        request(post(path), admin, json.writeValueAsString(input)).andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.detail").isNotEmpty());
        input.putNull(field);
        request(post(path), admin, json.writeValueAsString(input)).andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.detail").isNotEmpty());
    }

    static Stream<Arguments> requiredCreateFields() {
        String validUser = """
            {"email":"required-field@example.test","displayName":"Required Fields",
             "password":"example-password","active":true}
            """;
        String validLogin = """
            {"email":"admin@example.test","password":"example-password"}
            """;
        return Stream.of(
            List.of("name", "slug", "timezone", "locale").stream()
                .map(field -> Arguments.of(SCHOOLS, field, schoolCreateBody("required-field"))),
            List.of("email", "displayName", "password", "active").stream()
                .map(field -> Arguments.of(USERS, field, validUser)),
            List.of("email", "password").stream()
                .map(field -> Arguments.of(SESSION, field, validLogin)))
            .flatMap(fields -> fields);
    }

    @Test
    void logoutRevokesOnlyThePresentedToken() throws Exception {
        String email = "parallel-sessions@example.test";
        user(email);
        String first = login(email);
        String second = login(email);

        assertThat(first).isNotEqualTo(second);
        request(delete(SESSION), first, null).andExpect(status().isNoContent());
        request(get(SESSION), first, null).andExpect(status().isUnauthorized());
        request(get(SESSION), second, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.platformAdmin").value(false));
        request(get(SESSION), "a".repeat(43), null).andExpect(status().isUnauthorized());
        request(get(SESSION), "not-a-token", null).andExpect(status().isUnauthorized());
    }

    private static int[] runTogether(Callable<Integer> first, Callable<Integer> second) throws Exception {
        var barrier = new CyclicBarrier(2);
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            var firstResult = executor.submit(() -> {
                barrier.await(10, TimeUnit.SECONDS);
                return first.call();
            });
            var secondResult = executor.submit(() -> {
                barrier.await(10, TimeUnit.SECONDS);
                return second.call();
            });
            return new int[] {firstResult.get(15, TimeUnit.SECONDS), secondResult.get(15, TimeUnit.SECONDS)};
        }
    }

    @Test
    void selfRegistrationAndSchoolCreationGrantOnlyTheNewSchool() throws Exception {
        String email = "self-registration@example.test";
        String registration = """
            {"email":"self-registration@example.test","displayName":"School Owner","password":"example-password"}
            """;
        request(post("/v1/registration"), null, registration).andExpect(status().isCreated())
            .andExpect(jsonPath("$.active").value(true));
        request(post("/v1/registration"), null, registration).andExpect(status().isConflict())
            .andExpect(jsonPath("$.detail").value("Já existe uma conta com este e-mail. Entre pelo método usado no cadastro."));
        String owner = login(email);
        String school = SCHOOLS + "/" + createdId(request(post(SCHOOLS), owner, """
            {"name":"New School","slug":"self-created","timezone":"UTC","locale":"pt-BR"}
            """).andExpect(jsonPath("$.status").value("PENDING")).andExpect(jsonPath("$.active").value(false)));
        String other = school("unrelated-self-registration");
        request(get(school), owner, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("PENDING"));
        request(get(school), admin, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.active").value(false));
        request(get(school + "/memberships"), owner, null).andExpect(status().isOk());
        request(post(school + "/classrooms"), owner, CLASSROOM).andExpect(status().isCreated());
        request(put(school), owner, schoolBody("self-created", true)).andExpect(status().isForbidden());
        request(put(school), owner, schoolBody("self-created", false)).andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("PENDING"));
        request(put(school + "/activation"), admin, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("ACTIVE")).andExpect(jsonPath("$.active").value(true));
        request(get(school + "/memberships"), owner, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].role").value("SCHOOL_ADMIN"));
        request(get(other), owner, null).andExpect(status().isNotFound());
        request(get(USERS), owner, null).andExpect(status().isForbidden());
        request(post(SCHOOLS), owner, schoolCreateBody("self-created")).andExpect(status().isConflict());
        request(get(SCHOOLS), owner, null).andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void schoolAdminManagesStudentsWithSchoolIsolationAndPlatformOverride() throws Exception {
        String own = school("student-owner");
        String other = school("student-other");
        String email = "student-manager@example.test";
        user(email);
        member(own, email, "SCHOOL_ADMIN");
        String manager = login(email);
        String data = """
            {"name":"Student Example","birthDate":"2020-01-01","active":true}
            """;
        String students = own + "/students";

        request(post(students), manager, data.replace("2020", "2200")).andExpect(status().isBadRequest());
        String id = createdId(request(post(students), manager, data));
        request(get(students), manager, null).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));
        request(get(students + "/" + id), admin, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.birthDate").value("2020-01-01"));
        request(put(other + "/students/" + id), admin, data).andExpect(status().isNotFound());
        request(post(other + "/students"), manager, data).andExpect(status().isNotFound());
        request(put(students + "/" + id), manager, data.replace("2020-01-01", "2021-02-03")).andExpect(status().isOk())
            .andExpect(jsonPath("$.birthDate").value("2021-02-03"));
        request(delete(students + "/" + id), manager, null).andExpect(status().isNoContent());
        request(get(students + "/" + id), admin, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.active").value(false));
    }

    @Test
    void schoolLocationDerivesZoneAndRejectsAMunicipalityFromAnotherState() throws Exception {
        String email = "location-owner@example.test";
        user(email);
        String owner = login(email);
        String payload = """
            {"name":"Amazon School","slug":"amazon-location","locale":"pt-BR","timezone":"America/Sao_Paulo",
             "location":{"countryCode":"BR","stateCode":"AM","cityCode":1304062}}
            """;
        request(get("/v1/locations/BR/states"), owner, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(27));
        request(post(SCHOOLS), owner, payload.replace("\"AM\"", "\"SP\"")).andExpect(status().isBadRequest());
        String id = createdId(request(post(SCHOOLS), owner, payload)
            .andExpect(jsonPath("$.timezone").value("America/Eirunepe"))
            .andExpect(jsonPath("$.location.cityCode").value(1304062)));
        request(get(SCHOOLS + "/" + id), owner, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.location.stateCode").value("AM"));
    }

    @Test
    void studentClassroomCanBeChosenOnCreationTransferredAndClearedWithSchoolIsolation() throws Exception {
        String own = school("classroom-student-owner");
        String other = school("classroom-student-other");
        String email = "classroom-student-manager@example.test";
        user(email);
        member(own, email, "SCHOOL_ADMIN");
        String manager = login(email);
        String first = createdId(request(post(own + "/classrooms"), manager, CLASSROOM));
        String second = createdId(request(post(own + "/classrooms"), manager, CLASSROOM.replace("Example", "Second")
            .replace("2026", "2027")));
        String foreign = createdId(request(post(other + "/classrooms"), admin, CLASSROOM));
        String student = """
            {"name":"Classroom Student","birthDate":"2020-01-01","active":true,"classroomId":"%s"}
            """;
        request(post(own + "/students"), manager, student.formatted(foreign)).andExpect(status().isNotFound());
        String id = createdId(request(post(own + "/students"), manager, student.formatted(first))
            .andExpect(jsonPath("$.classroomId").value(first)));
        String path = own + "/students/" + id;
        request(put(path), manager, """
            {"name":"Renamed Student","birthDate":"2020-01-01","active":true}
            """).andExpect(status().isOk()).andExpect(jsonPath("$.classroomId").value(first));
        request(put(path + "/classroom"), manager, "{}").andExpect(status().isBadRequest());
        request(put(path + "/classroom"), manager, "{\"classroomId\":\"" + foreign + "\"}").andExpect(status().isNotFound());
        request(put(path + "/classroom"), manager, "{\"classroomId\":\"" + second + "\"}").andExpect(status().isOk())
            .andExpect(jsonPath("$.classroomId").value(second));
        request(delete(own + "/classrooms/" + first), manager, null).andExpect(status().isNoContent());
        request(put(path + "/classroom"), manager, "{\"classroomId\":\"" + first + "\"}").andExpect(status().isConflict());
        request(put(path + "/classroom"), manager, "{\"classroomId\":null}").andExpect(status().isOk())
            .andExpect(jsonPath("$.classroomId").doesNotExist());
    }

    @Test
    void schoolAdminInvitesTeacherToRegisterAndTokenCanOnlyBeUsedOnce() throws Exception {
        String school = school("teacher-invite");
        String owner = "teacher-invite-owner@example.test";
        user(owner);
        member(school, owner, "SCHOOL_ADMIN");
        String manager = login(owner);
        String email = "invited-new-teacher@example.test";
        String invitations = school + "/invitations";

        request(post(school + "/memberships"), manager, membershipBody(email, "TEACHER"))
            .andExpect(status().isForbidden());
        JsonNode issued = body(request(post(invitations), manager, membershipBody(email, "TEACHER"))
            .andExpect(status().isCreated()));
        String token = issued.required("token").asText();
        String acceptance = """
            {"token":"%s","account":{"displayName":"Invited Teacher","password":"example-password"}}
            """.formatted(token);
        int[] results = runTogether(
            () -> request(post("/v1/invitations/accept"), null, acceptance).andReturn().getResponse().getStatus(),
            () -> request(post("/v1/invitations/accept"), null, acceptance).andReturn().getResponse().getStatus());
        assertThat(results).containsExactlyInAnyOrder(200, 409);
        assertThat(login(email)).isNotBlank();
        request(get(school + "/memberships"), manager, null).andExpect(status().isOk())
            .andExpect(jsonPath("$[?(@.email == 'invited-new-teacher@example.test')].role").value(org.hamcrest.Matchers.contains("TEACHER")));
        request(get(invitations), manager, null).andExpect(status().isOk())
            .andExpect(jsonPath("$[0].acceptedAt").isNotEmpty()).andExpect(jsonPath("$[0].token").doesNotExist());
    }

    @Test
    void existingAccountInvitationsRequireMatchingSignInAndSchoolScopedRevocation() throws Exception {
        String school = school("existing-account-invite");
        String other = school("existing-account-invite-other");
        String email = "invited-existing@example.test";
        user(email);
        String invited = login(email);
        JsonNode issued = body(request(post(school + "/invitations"), admin, membershipBody(email, "GUARDIAN"))
            .andExpect(status().isCreated()));
        String acceptance = """
            {"token":"%s"}
            """.formatted(issued.required("token").asText());
        String id = issued.required("invitation").required("id").asText();

        request(post("/v1/invitations/accept"), null, acceptance).andExpect(status().isUnauthorized());
        request(post("/v1/invitations/accept"), admin, acceptance).andExpect(status().isForbidden());
        request(delete(other + "/invitations/" + id), admin, null).andExpect(status().isNotFound());
        request(post("/v1/invitations/accept"), invited, acceptance).andExpect(status().isOk())
            .andExpect(jsonPath("$.role").value("GUARDIAN"));
        request(delete(school + "/invitations/" + id), admin, null).andExpect(status().isConflict());

        JsonNode another = body(request(post(school + "/invitations"), admin, membershipBody(email, "TEACHER"))
            .andExpect(status().isCreated()));
        request(delete(school + "/invitations/" + another.required("invitation").required("id").asText()), admin, null)
            .andExpect(status().isNoContent());
        request(post("/v1/invitations/accept"), invited,
            acceptance.replace(issued.required("token").asText(), another.required("token").asText()))
            .andExpect(status().isConflict());
    }

    @Test
    void platformCanInviteNewSchoolAdminAndExpiredInvitesCannotCreateAccounts() throws Exception {
        String school = school("platform-admin-invite");
        String expiredEmail = "expired-invited-account@example.test";
        JsonNode expired = body(request(post(school + "/invitations"), admin, membershipBody(expiredEmail, "GUARDIAN"))
            .andExpect(status().isCreated()));
        jdbc.update("update school_invitations set expires_at = now() - interval '1 minute' where id = ?",
            UUID.fromString(expired.required("invitation").required("id").asText()));
        String registration = """
            {"token":"%s","account":{"displayName":"Invited Admin","password":"example-password"}}
            """;
        request(post("/v1/invitations/accept"), null, registration.formatted(expired.required("token").asText()))
            .andExpect(status().isConflict());
        request(post(SESSION), null, """
            {"email":"expired-invited-account@example.test","password":"example-password"}
            """).andExpect(status().isUnauthorized());

        String newAdmin = "platform-invited-admin@example.test";
        JsonNode issued = body(request(post(school + "/invitations"), admin, membershipBody(newAdmin, "SCHOOL_ADMIN"))
            .andExpect(status().isCreated()));
        request(post("/v1/invitations/accept"), null, registration.formatted(issued.required("token").asText()))
            .andExpect(status().isOk()).andExpect(jsonPath("$.role").value("SCHOOL_ADMIN"));
        String token = login(newAdmin);
        request(get(school), token, null).andExpect(status().isOk());
        request(get(USERS), token, null).andExpect(status().isForbidden());
    }

    @Test
    void schoolAdminCanInviteAnotherAdminWithoutReplacingTheirExistingRoles() throws Exception {
        String school = school("delegated-school-admin");
        String other = school("delegated-other-school");
        String ownerEmail = "delegated-owner@example.test";
        String inviteeEmail = "delegated-invitee@example.test";
        user(ownerEmail);
        user(inviteeEmail);
        String ownerId = member(school, ownerEmail, "SCHOOL_ADMIN");
        String teacherId = member(school, inviteeEmail, "TEACHER");
        member(school, inviteeEmail, "GUARDIAN");
        member(other, inviteeEmail, "GUARDIAN");
        String owner = login(ownerEmail);
        String invitee = login(inviteeEmail);
        String invitations = school + "/invitations";

        request(delete(school + "/memberships/" + ownerId), owner, null).andExpect(status().isConflict());
        request(post(other + "/invitations"), owner, membershipBody(inviteeEmail, "SCHOOL_ADMIN"))
            .andExpect(status().isNotFound());
        request(put(school + "/memberships/" + teacherId), owner, """
            {"role":"SCHOOL_ADMIN","active":true}
            """).andExpect(status().isForbidden());

        JsonNode issued = body(request(post(invitations), owner, membershipBody(inviteeEmail, "SCHOOL_ADMIN"))
            .andExpect(status().isCreated()));
        String token = issued.required("token").asText();
        assertThat(issued.required("link").asText()).isEqualTo("http://localhost:3000/invite#token=" + token);
        String acceptance = """
            {"token":"%s"}
            """.formatted(token);
        String delegatedId = body(request(post("/v1/invitations/accept"), invitee, acceptance)
            .andExpect(status().isOk()).andExpect(jsonPath("$.role").value("SCHOOL_ADMIN"))).required("id").asText();

        request(get("/v1/session/memberships"), null, null).andExpect(status().isUnauthorized());
        JsonNode roles = body(request(get("/v1/session/memberships"), invitee, null).andExpect(status().isOk()));
        assertThat(roles.findValuesAsText("role")).containsExactlyInAnyOrder("GUARDIAN", "GUARDIAN", "TEACHER", "SCHOOL_ADMIN");
        assertThat(roles.findValuesAsText("schoolId"))
            .containsExactlyInAnyOrder(school.substring(SCHOOLS.length() + 1), school.substring(SCHOOLS.length() + 1),
                school.substring(SCHOOLS.length() + 1), other.substring(SCHOOLS.length() + 1));

        JsonNode pending = body(request(post(invitations), owner, membershipBody("stale-invite@example.test", "SCHOOL_ADMIN"))
            .andExpect(status().isCreated()));
        request(delete(school + "/memberships/" + ownerId), invitee, null).andExpect(status().isNoContent());
        request(post("/v1/invitations/accept"), null, """
            {"token":"%s","account":{"displayName":"Stale invitation","password":"example-password"}}
            """.formatted(pending.required("token").asText())).andExpect(status().isConflict());
        request(delete(school + "/memberships/" + delegatedId), invitee, null).andExpect(status().isConflict());
        request(delete(other), admin, null).andExpect(status().isNoContent());
        request(get("/v1/session/memberships"), invitee, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(4))
            .andExpect(jsonPath("$[?(@.schoolActive == false)].role").value(org.hamcrest.Matchers.contains("GUARDIAN")));
    }

    @Test
    void creationRejectsLifecycleFieldsForAnyCallerAndValidRegistrationRemainsPending() throws Exception {
        String email = "forced-pending@example.test";
        user(email);
        String account = login(email);
        for (String token : List.of(account, admin)) {
            request(post(SCHOOLS), token, schoolBody("forced-pending", true)).andExpect(status().isBadRequest());
            var manipulated = (ObjectNode) json.readTree(schoolCreateBody("forced-pending"));
            manipulated.put("status", "ACTIVE");
            request(post(SCHOOLS), token, json.writeValueAsString(manipulated)).andExpect(status().isBadRequest());
        }
        String own = SCHOOLS + "/" + createdId(request(post(SCHOOLS), account, schoolCreateBody("forced-pending"))
            .andExpect(jsonPath("$.status").value("PENDING"))
            .andExpect(jsonPath("$.active").value(false)));
        String managed = SCHOOLS + "/" + createdId(request(post(SCHOOLS), admin, withSchoolOwner(schoolCreateBody("platform-pending"), "admin@example.test", "Platform Admin"))
            .andExpect(jsonPath("$.status").value("PENDING"))
            .andExpect(jsonPath("$.active").value(false)));

        request(delete(own), account, null).andExpect(status().isForbidden());
        request(delete(own), admin, null).andExpect(status().isNoContent());
        request(get(own), admin, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("INACTIVE"))
            .andExpect(jsonPath("$.active").value(false));
        request(get(own), account, null).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("INACTIVE"));
        request(put(managed + "/activation"), admin, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("ACTIVE")).andExpect(jsonPath("$.active").value(true));
    }

    @Test
    void socialProvidersInitiateStatefulAuthorizationWithThePublicCallback() throws Exception {
        mvc.perform(get("/v1/social/providers")).andExpect(status().isOk())
            .andExpect(jsonPath("$[0]").value("google")).andExpect(jsonPath("$[1]").value("facebook"));
        mvc.perform(get("/login/oauth2/code/google").param("code", "invalid").param("state", "invalid"))
            .andExpect(status().isFound())
            .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl("/?social=failed"));
        for (String provider : List.of("google", "facebook")) {
            String redirect = mvc.perform(get("/oauth2/authorization/" + provider))
                .andExpect(status().is3xxRedirection()).andReturn().getResponse().getRedirectedUrl();
            assertThat(URLDecoder.decode(redirect, StandardCharsets.UTF_8)).contains("state=", "client_id=test-" + provider,
                "redirect_uri=http://localhost:3000/api/school-core/login/oauth2/code/" + provider);
        }
    }

    @ParameterizedTest
    @org.junit.jupiter.params.provider.EnumSource(SocialProvider.class)
    void socialExchangeCreatesAccountAndUsesProviderSubjectOnLaterLogins(SocialProvider provider) throws Exception {
        String email = provider.name().toLowerCase(java.util.Locale.ROOT) + "-signup@example.test";
        MockHttpSession handoff = socialHandoff(provider, "provider-account-123", Optional.of(email), Instant.now().plusSeconds(60));
        mvc.perform(get(USERS).session(handoff)).andExpect(status().isUnauthorized());
        mvc.perform(post("/v1/social/exchange").session(handoff)).andExpect(status().isBadRequest());
        JsonNode first = body(mvc.perform(post("/v1/social/exchange").session(handoff)
            .header("X-Core-Social-Exchange", "true")).andExpect(status().isOk()));
        assertThat(handoff.isInvalid()).isTrue();
        request(post("/v1/registration").header("Accept-Language", "en").locale(java.util.Locale.ENGLISH), null, """
            {"email":"%s","displayName":"Duplicate User","password":"example-password"}
            """.formatted(email.toUpperCase(java.util.Locale.ROOT))).andExpect(status().isConflict())
            .andExpect(jsonPath("$.detail").value("An account already uses this email. Sign in using its existing method."));
        request(get(SESSION), first.required("token").asText(), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.platformAdmin").value(false));

        JsonNode returned = body(mvc.perform(post("/v1/social/exchange")
            .session(socialHandoff(provider, "provider-account-123", Optional.empty(), Instant.now().plusSeconds(60)))
            .header("X-Core-Social-Exchange", "true")).andExpect(status().isOk()));
        assertThat(returned.required("user").required("id")).isEqualTo(first.required("user").required("id"));
        mvc.perform(post("/v1/social/exchange").header("X-Core-Social-Exchange", "true"))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void socialExchangeRejectsEmailCollisionsAndMissingEmailWithoutLinkingAccounts() throws Exception {
        String email = "existing-local-for-social@example.test";
        user(email);
        mvc.perform(post("/v1/social/exchange")
            .session(socialHandoff(SocialProvider.GOOGLE, "collision", Optional.of(email), Instant.now().plusSeconds(60)))
            .header("X-Core-Social-Exchange", "true")).andExpect(status().isConflict());
        mvc.perform(post("/v1/social/exchange")
            .session(socialHandoff(SocialProvider.GOOGLE, "collision", Optional.empty(), Instant.now().plusSeconds(60)))
            .header("X-Core-Social-Exchange", "true")).andExpect(status().isBadRequest());
        mvc.perform(post("/v1/social/exchange")
            .session(socialHandoff(SocialProvider.FACEBOOK, "expired", Optional.of(email), Instant.now().minusSeconds(60)))
            .header("X-Core-Social-Exchange", "true")).andExpect(status().isUnauthorized());
        assertThat(login(email)).isNotBlank();
    }

    private static MockHttpSession socialHandoff(SocialProvider provider, String subject, Optional<String> email,
                                                 Instant expiry) {
        var session = new MockHttpSession();
        session.setAttribute(SocialLoginTicket.SESSION_ATTRIBUTE, new SocialLoginTicket(provider, subject, email,
            Optional.of("Social User"), expiry, new AtomicBoolean()));
        return session;
    }

    @Test
    @ExtendWith(OutputCaptureExtension.class)
    void registrationExplainsValidationAndLogsTheFailureWithoutCredentials(CapturedOutput output) throws Exception {
        request(post("/v1/registration"), null, """
            {"email":"validation-private@example.test","displayName":"Sample User","password":"privatepw"}
            """).andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.detail").value("Senha: use de 10 a 72 caracteres e no máximo 72 bytes em UTF-8."));

        String logs = output.getAll();
        assertThat(logs).contains("method=POST route=/v1/registration status=400", "HTTP failure requestId=",
            "org.springframework.web.bind.MethodArgumentNotValidException", "at org.springframework.")
            .doesNotContain("validation-private@example.test", "privatepw");

        request(post("/v1/registration"), null, """
            {"displayName":"Sample User","password":"example-password"}
            """).andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.detail").value("Preencha corretamente o campo E-mail."));
    }

    @Test
    void localizesValidationAndBusinessErrorsAndDefaultsToPortuguese() throws Exception {
        String registration = """
            {"email":"example@example.test","displayName":"Sample User","cpf":"123","password":"example-password"}
            """;
        request(post("/v1/registration").header("Accept-Language", "en-US").locale(Locale.US), null, registration)
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.title").value("Bad Request"))
            .andExpect(jsonPath("$.detail").value("CPF: enter 11 digits without punctuation."));
        request(post("/v1/registration").header("Accept-Language", "fr-FR").locale(Locale.FRANCE), null, registration)
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.title").value("Requisição inválida"))
            .andExpect(jsonPath("$.detail").value("CPF: informe 11 dígitos, sem pontos ou traço."));

        String login = """
            {"email":"unknown-login@example.test","password":"example-password"}
            """;
        request(post(SESSION).header("Accept-Language", "en").locale(Locale.ENGLISH), null, login)
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.detail").value("Invalid email or password"));
        request(post(SESSION), null, login)
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.detail").value("E-mail ou senha inválidos."));
        request(post("/v1/registration").header("Accept-Language", "en").locale(Locale.ENGLISH), null, """
            {"displayName":"Sample User","password":"example-password"}
            """).andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.detail").value("Enter a valid value for Email."));
        request(post("/v1/session/memberships"), admin, null).andExpect(status().isMethodNotAllowed())
            .andExpect(jsonPath("$.detail").value("Método HTTP não permitido para esta rota."));
    }

    @Test
    void platformProvisioningRequiresOwnerAndIssuesOnlyOneTemporaryPassword() throws Exception {
        String owner = "provisioned-owner@example.test";
        request(post(SCHOOLS), admin, schoolCreateBody("missing-owner")).andExpect(status().isBadRequest());
        JsonNode created = body(request(post(SCHOOLS), admin, withSchoolOwner(schoolCreateBody("provision-owner"),
            owner, "Provisioned Owner")).andExpect(status().isCreated()));
        String school = SCHOOLS + "/" + created.required("id").asText();
        String temporary = created.required("temporaryAccess").required("password").asText();
        assertThat(temporary).hasSize(43);
        request(post(SESSION), null, """
            {"email":"%s","password":"%s"}
            """.formatted(owner, temporary)).andExpect(status().isForbidden())
            .andExpect(jsonPath("$.type").value("urn:nicokids:password-change-required"))
            .andExpect(jsonPath("$.token").doesNotExist());

        JsonNode second = body(request(post(SCHOOLS), admin, withSchoolOwner(schoolCreateBody("reuse-provision-owner"),
            owner, "Name should not change")).andExpect(status().isCreated()));
        assertThat(second.has("temporaryAccess")).isFalse();
        request(post(SESSION + "/temporary-password"), null, """
            {"email":"%s","temporaryPassword":"%s","newPassword":"simple123"}
            """.formatted(owner, temporary)).andExpect(status().isBadRequest());
        String rotation = """
            {"email":"%s","temporaryPassword":"%s","newPassword":"simple1234"}
            """.formatted(owner, temporary);
        String token = body(request(post(SESSION + "/temporary-password"), null, rotation).andExpect(status().isOk()))
            .required("token").asText();
        request(get(school), token, null).andExpect(status().isOk());
        request(post(SESSION + "/temporary-password"), null, rotation).andExpect(status().isUnauthorized());
        request(put(school + "/activation"), token, null).andExpect(status().isForbidden());
        request(put(school), admin, schoolBody("provision-owner", true)).andExpect(status().isBadRequest());
        request(put(school + "/activation"), admin, null).andExpect(status().isOk());
        request(put(school + "/activation"), admin, null).andExpect(status().isOk());
        assertThat(jdbc.queryForObject("select count(*) from school_activations where school_id = ? and confirmed_by = " +
            "(select id from users where email = 'admin@example.test')", Long.class,
            UUID.fromString(created.required("id").asText()))).isEqualTo(1);
    }

    @Test
    void activationRequiresAnActiveSchoolAdministrator() throws Exception {
        UUID id = UUID.randomUUID();
        jdbc.update("insert into schools (id, name, slug, timezone, locale) values (?, ?, ?, ?, ?)",
            id, "Legacy School", "legacy-without-owner", "UTC", "pt-BR");
        request(put(SCHOOLS + "/" + id + "/activation"), admin, null).andExpect(status().isConflict());
        request(get(SCHOOLS + "/" + id), admin, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("PENDING"));
    }

    @Test
    void temporaryCredentialsAreUniqueAndExpireWithoutGrantingSessions() throws Exception {
        String firstEmail = "provision-expired@example.test";
        String otherEmail = "provision-different@example.test";
        JsonNode first = body(request(post(SCHOOLS), admin,
            withSchoolOwner(schoolCreateBody("expire-provision"), firstEmail, "First Owner"))
            .andExpect(status().isCreated()));
        JsonNode second = body(request(post(SCHOOLS), admin,
            withSchoolOwner(schoolCreateBody("another-provision"), otherEmail, "Other Owner"))
            .andExpect(status().isCreated()));
        String firstPassword = first.required("temporaryAccess").required("password").asText();
        assertThat(firstPassword).isNotEqualTo(second.required("temporaryAccess").required("password").asText());
        jdbc.update("update local_credentials set temporary_expires_at = now() - interval '1 minute' " +
            "where user_id = (select id from users where email = ?)", firstEmail);
        request(post(SESSION), null, """
            {"email":"%s","password":"%s"}
            """.formatted(firstEmail, firstPassword)).andExpect(status().isUnauthorized());
        request(post(SESSION + "/temporary-password"), null, """
            {"email":"%s","temporaryPassword":"%s","newPassword":"example-password"}
            """.formatted(firstEmail, firstPassword)).andExpect(status().isUnauthorized());
    }

    private String login(String email) throws Exception {
        return body(request(post(SESSION), null, """
            {"email":"%s","password":"%s"}
            """.formatted(email, PASSWORD)).andExpect(status().isOk())).required("token").asText();
    }

    private String school(String slug) throws Exception {
        String school = SCHOOLS + "/" + createdId(request(post(SCHOOLS), admin, withSchoolOwner(schoolCreateBody(slug), "admin@example.test", "Platform Admin"))
            .andExpect(jsonPath("$.status").value("PENDING"))
            .andExpect(jsonPath("$.active").value(false)));
        request(put(school + "/activation"), admin, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("ACTIVE"));
        JsonNode memberships = body(request(get(school + "/memberships"), admin, null).andExpect(status().isOk()));
        fixtureOwners.put(school, memberships.get(0).required("id").asText());
        return school;
    }

    private String withSchoolOwner(String profile, String email, String name) throws Exception {
        var payload = (ObjectNode) json.readTree(profile);
        payload.putObject("owner").put("email", email).put("displayName", name);
        return json.writeValueAsString(payload);
    }

    private static String schoolCreateBody(String slug) {
        return """
            {"name":"Test School","slug":"%s","timezone":"America/Sao_Paulo","locale":"pt-BR"}
            """.formatted(slug);
    }

    private static String schoolBody(String slug, boolean active) {
        return """
            {"name":"Test School","slug":"%s","timezone":"America/Sao_Paulo","locale":"pt-BR","active":%s}
            """.formatted(slug, active);
    }

    private String user(String email) throws Exception {
        return createdId(request(post(USERS), admin, """
            {"email":"%s","displayName":"Test User","password":"%s","active":true}
            """.formatted(email, PASSWORD)));
    }

    private String member(String school, String email, String role) throws Exception {
        String id = createdId(request(post(school + "/memberships"), admin, membershipBody(email, role)));
        if ("SCHOOL_ADMIN".equals(role)) {
            String fixtureOwner = fixtureOwners.remove(school);
            if (fixtureOwner != null) {
                request(delete(school + "/memberships/" + fixtureOwner), admin, null).andExpect(status().isNoContent());
            }
        }
        return id;
    }

    private static String membershipBody(String email, String role) {
        return """
            {"email":"%s","role":"%s"}
            """.formatted(email, role);
    }

    private String createdId(ResultActions response) throws Exception {
        return body(response.andExpect(status().isCreated())).required("id").asText();
    }

    private JsonNode body(ResultActions response) throws Exception {
        return json.readTree(response.andReturn().getResponse().getContentAsByteArray());
    }

    private ResultActions request(MockHttpServletRequestBuilder request, String token, String body) throws Exception {
        if (token != null) {
            request.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        }
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        return mvc.perform(request);
    }
}

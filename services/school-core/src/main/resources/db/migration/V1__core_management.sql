CREATE TABLE users (
    id uuid PRIMARY KEY,
    email varchar(254) NOT NULL UNIQUE CHECK (email = lower(email)),
    display_name varchar(120) NOT NULL,
    phone varchar(32),
    cpf varchar(11) CHECK (cpf ~ '^[0-9]{11}$'),
    active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE local_credentials (
    user_id uuid PRIMARY KEY REFERENCES users(id),
    password_hash text NOT NULL
);

CREATE TABLE platform_role_assignments (
    user_id uuid PRIMARY KEY REFERENCES users(id),
    role text NOT NULL CHECK (role = 'PLATFORM_ADMIN')
);

CREATE TABLE schools (
    id uuid PRIMARY KEY,
    name varchar(150) NOT NULL,
    slug varchar(80) NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    timezone varchar(64) NOT NULL,
    locale varchar(32) NOT NULL,
    email varchar(254),
    phone varchar(32),
    cnpj varchar(14) CHECK (cnpj ~ '^[A-Z0-9]{12}[0-9]{2}$'),
    active boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    status text NOT NULL DEFAULT 'PENDING',
    CONSTRAINT schools_status_check CHECK (status IN ('PENDING', 'ACTIVE', 'INACTIVE', 'BANNED')),
    CONSTRAINT schools_status_active_check CHECK (active = (status = 'ACTIVE'))
);

CREATE TABLE memberships (
    id uuid PRIMARY KEY,
    school_id uuid NOT NULL REFERENCES schools(id),
    user_id uuid NOT NULL REFERENCES users(id),
    role text NOT NULL CHECK (role IN ('SCHOOL_ADMIN', 'TEACHER', 'GUARDIAN')),
    created_at timestamptz NOT NULL DEFAULT now(),
    revoked_at timestamptz,
    UNIQUE (school_id, user_id, role)
);

CREATE INDEX memberships_user_idx ON memberships (user_id) WHERE revoked_at IS NULL;

CREATE TABLE classrooms (
    id uuid PRIMARY KEY,
    school_id uuid NOT NULL REFERENCES schools(id),
    name varchar(120) NOT NULL,
    school_year smallint NOT NULL CHECK (school_year BETWEEN 1900 AND 2200),
    capacity integer CHECK (capacity > 0),
    active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX classrooms_unique_name
    ON classrooms (school_id, school_year, lower(name));

CREATE TABLE login_sessions (
    token_hash char(64) PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES users(id),
    expires_at timestamptz NOT NULL
);
CREATE INDEX login_sessions_user_idx ON login_sessions (user_id);
CREATE INDEX login_sessions_expiry_idx ON login_sessions (expires_at);

CREATE TABLE students (
    id uuid PRIMARY KEY,
    school_id uuid NOT NULL REFERENCES schools(id),
    name varchar(150) NOT NULL,
    birth_date date,
    active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX students_school_idx ON students (school_id);

CREATE TABLE school_invitations (
    id uuid PRIMARY KEY,
    school_id uuid NOT NULL REFERENCES schools(id),
    email varchar(254) NOT NULL CHECK (email = lower(email)),
    role text NOT NULL CHECK (role IN ('SCHOOL_ADMIN', 'TEACHER', 'GUARDIAN')),
    created_by uuid NOT NULL REFERENCES users(id),
    token_hash char(64) NOT NULL UNIQUE,
    expires_at timestamptz NOT NULL,
    accepted_at timestamptz,
    revoked_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (accepted_at IS NULL OR revoked_at IS NULL)
);

CREATE INDEX school_invitations_school_idx ON school_invitations (school_id);

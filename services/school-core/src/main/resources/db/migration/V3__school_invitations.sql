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

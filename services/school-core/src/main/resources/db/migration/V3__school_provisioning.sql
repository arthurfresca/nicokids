ALTER TABLE local_credentials ADD COLUMN temporary_expires_at timestamptz;

CREATE TABLE school_activations (
    id uuid PRIMARY KEY,
    school_id uuid NOT NULL REFERENCES schools(id),
    confirmed_by uuid NOT NULL REFERENCES users(id),
    confirmed_at timestamptz NOT NULL
);

CREATE INDEX school_activations_school_idx ON school_activations (school_id, confirmed_at);

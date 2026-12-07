CREATE TABLE social_identities (
    provider text NOT NULL CHECK (provider IN ('GOOGLE', 'FACEBOOK')),
    subject varchar(255) NOT NULL,
    user_id uuid NOT NULL REFERENCES users(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (provider, subject),
    UNIQUE (user_id, provider)
);

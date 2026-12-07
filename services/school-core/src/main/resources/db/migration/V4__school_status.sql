ALTER TABLE schools ADD COLUMN status text;

UPDATE schools SET status = CASE WHEN active THEN 'ACTIVE' ELSE 'INACTIVE' END;

ALTER TABLE schools
    ALTER COLUMN status SET NOT NULL,
    ALTER COLUMN status SET DEFAULT 'PENDING',
    ALTER COLUMN active SET DEFAULT false,
    ADD CONSTRAINT schools_status_check CHECK (status IN ('PENDING', 'ACTIVE', 'INACTIVE')),
    ADD CONSTRAINT schools_status_active_check CHECK (active = (status = 'ACTIVE'));

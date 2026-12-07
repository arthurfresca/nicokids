CREATE TABLE students (
    id uuid PRIMARY KEY,
    school_id uuid NOT NULL REFERENCES schools(id),
    name varchar(150) NOT NULL,
    birth_date date,
    active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX students_school_idx ON students (school_id);

ALTER TABLE classrooms ADD CONSTRAINT classrooms_school_id_id_key UNIQUE (school_id, id);

ALTER TABLE students
    ADD COLUMN classroom_id uuid,
    ADD CONSTRAINT students_school_classroom_fk
        FOREIGN KEY (school_id, classroom_id) REFERENCES classrooms (school_id, id);

CREATE INDEX students_classroom_idx ON students (school_id, classroom_id) WHERE classroom_id IS NOT NULL;

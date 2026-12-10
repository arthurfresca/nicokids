ALTER TABLE schools
    ADD COLUMN country_code char(2),
    ADD COLUMN state_code char(2),
    ADD COLUMN city_code integer,
    ADD CONSTRAINT schools_complete_location CHECK (
        (country_code IS NULL AND state_code IS NULL AND city_code IS NULL)
        OR (country_code IS NOT NULL AND country_code = 'BR' AND state_code IS NOT NULL AND city_code IS NOT NULL)
    );

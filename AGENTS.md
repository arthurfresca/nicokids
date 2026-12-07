# Repository instructions

## Service documentation

Paths below are relative to the microservice being changed.

- Whenever the database data model changes, update `docs/data-model.svg` to reflect the new schema, fields, keys, and relationships.
- Whenever an API endpoint or contract changes, update `src/main/resources/META-INF/openapi.yaml` and `docs/api.svg` so the OpenAPI documentation, Swagger UI, and API diagram reflect the current API.
- Document implemented behavior. Label proposals separately from endpoints and tables that exist.

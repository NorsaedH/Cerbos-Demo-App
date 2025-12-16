## Init the database

- Set the postgres password via the UI
- Open a Cloud Shell to the instance

```sql
-- Connect to the keycloak database
\c keycloak

-- Create the public schema (though it typically exists by default)
CREATE SCHEMA IF NOT EXISTS public;

-- Create the IAM user role if it doesn't exist
CREATE ROLE "keycloak-service-account@cerbos-demos-8b19.iam";

-- Grant all privileges on the database to the IAM user
GRANT ALL PRIVILEGES ON DATABASE keycloak TO "keycloak-service-account@cerbos-demos-8b19.iam";

-- Grant all privileges on the public schema to the IAM user
GRANT ALL PRIVILEGES ON SCHEMA public TO "keycloak-service-account@cerbos-demos-8b19.iam";

-- Grant all privileges on all tables in the public schema to the IAM user
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO "keycloak-service-account@cerbos-demos-8b19.iam";

-- Grant all privileges on all sequences in the public schema to the IAM user
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO "keycloak-service-account@cerbos-demos-8b19.iam";

-- Grant all privileges on all functions in the public schema to the IAM user
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO "keycloak-service-account@cerbos-demos-8b19.iam";

```

```sql
-- Connect to the keycloak database
\c cerbfinance

-- Create the public schema (though it typically exists by default)
CREATE SCHEMA IF NOT EXISTS public;

-- Create the IAM user role if it doesn't exist
-- CREATE ROLE "cerbfinance-service-account@cerbos-demos-8b19.iam";

-- Grant all privileges on the database to the IAM user
GRANT ALL PRIVILEGES ON DATABASE cerbfinance TO "cerbfinance-svc@cerbos-demos-8b19.iam";

-- Grant all privileges on the public schema to the IAM user
GRANT ALL PRIVILEGES ON SCHEMA public TO "cerbfinance-svc@cerbos-demos-8b19.iam";

-- Grant all privileges on all tables in the public schema to the IAM user
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO "cerbfinance-svc@cerbos-demos-8b19.iam";

-- Grant all privileges on all sequences in the public schema to the IAM user
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO "cerbfinance-svc@cerbos-demos-8b19.iam";

-- Grant all privileges on all functions in the public schema to the IAM user
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO "cerbfinance-svc@cerbos-demos-8b19.iam";

```

\set ON_ERROR_STOP on

\if :{?app_password}
\else
  \set app_password 'change-me'
\endif

SELECT format('CREATE ROLE sawmoto LOGIN PASSWORD %L', :'app_password')
WHERE NOT EXISTS (
  SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'sawmoto'
)
\gexec

SELECT 'CREATE DATABASE sawmoto OWNER sawmoto'
WHERE NOT EXISTS (
  SELECT 1 FROM pg_catalog.pg_database WHERE datname = 'sawmoto'
)
\gexec

SELECT 'CREATE DATABASE sawmoto_test OWNER sawmoto'
WHERE NOT EXISTS (
  SELECT 1 FROM pg_catalog.pg_database WHERE datname = 'sawmoto_test'
)
\gexec

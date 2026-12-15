-- Remove de anon e authenticated os privilégios que vieram dos DEFAULT PRIVILEGES do projeto
-- (TRUNCATE, REFERENCES, TRIGGER, MAINTAIN). Ninguém do app precisa deles, e o RLS não bloqueia TRUNCATE.
-- SELECT/INSERT/UPDATE/DELETE continuam como definidos na migration _grants_explicitos.

revoke truncate, references, trigger, maintain on all tables in schema public from anon, authenticated;

-- Tabelas criadas no futuro pelo postgres também não recebem esses privilégios automaticamente.
alter default privileges for role postgres in schema public
  revoke truncate, references, trigger, maintain on tables from anon, authenticated;

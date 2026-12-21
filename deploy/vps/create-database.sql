-- À lancer une fois dans le PostgreSQL partagé, avec -v password=… (voir DEPLOY.md).
CREATE ROLE kadath LOGIN PASSWORD :'password' CONNECTION LIMIT 10;
CREATE DATABASE kadath OWNER kadath;
-- Chacun chez soi : par défaut, tout utilisateur peut se connecter à toute base.
REVOKE CONNECT ON DATABASE kadath, macon, boutique, lenecessaire, postgres FROM PUBLIC;

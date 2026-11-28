create table session_auth (
    id uuid primary key,
    utilisateur_id bigint not null references utilisateur(id) on delete cascade,
    expire_a timestamptz not null,
    mfa_verifiee boolean not null
);

create index session_auth_expiration on session_auth(expire_a);
create index session_auth_utilisateur on session_auth(utilisateur_id);

create table tentative_auth (
    cle varchar(64) primary key,
    expire_a timestamptz not null,
    tentatives integer not null
);

create index tentative_auth_expiration on tentative_auth(expire_a);

create table dernier_code_admin (
    utilisateur_id bigint primary key references utilisateur(id) on delete cascade,
    pas_temps bigint not null
);

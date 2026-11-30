-- Noter un plat (extension hors cahier des charges, a la demande) : tout
-- client connecte peut donner une note de 1 a 5 a un plat, visible en
-- moyenne sur la carte publique. Une seule note par client et par plat :
-- la renoter la met simplement a jour.
create table note_plat (
    id         bigint generated always as identity primary key,
    plat_id    bigint not null references plat(id) on delete cascade,
    client_id  bigint not null references utilisateur(id) on delete cascade,
    note       integer not null check (note between 1 and 5),
    cree_le    timestamptz not null default now(),
    unique (plat_id, client_id)
);

create index note_plat_plat on note_plat(plat_id);

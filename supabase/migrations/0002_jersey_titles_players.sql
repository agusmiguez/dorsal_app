-- DORSAL — Migración: agregar títulos y jugadores icónicos a la tabla jersey
-- Ejecutar en el SQL Editor de Supabase, o guardar como migración.

alter table jersey
  add column if not exists titles         text[] not null default '{}',
  add column if not exists iconic_players text[] not null default '{}';

comment on column jersey.titles         is 'Títulos ganados con esta camiseta, ej. {"Champions League 2002/03"}';
comment on column jersey.iconic_players is 'Jugadores icónicos que la usaron, ej. {"Shevchenko","Maldini"}';

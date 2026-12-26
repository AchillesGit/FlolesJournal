-- Expand the picker without changing existing icon indices.
alter table public.floles_recipes drop constraint floles_recipes_icon_check;
alter table public.floles_recipes add constraint floles_recipes_icon_check check (icon between 0 and 23);

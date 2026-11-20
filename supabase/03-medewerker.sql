-- Maak de gebruiker eerst aan in Authentication > Users.
-- Vervang hieronder het voorbeeldadres, de getoonde naam en eventueel de rol.
do $$
declare
  medewerker_email text := 'vul-hier-je-eigen-mailadres-in';
  medewerker_naam text := 'Kevin';
  medewerker_rol text := 'beheerder'; -- beheerder of agent
  account_id uuid;
begin
  select id into account_id from auth.users where lower(email) = lower(trim(medewerker_email));
  if account_id is null then
    raise exception 'Geen account met dit adres. Controleer Authentication > Users en het ingevulde e-mailadres.';
  end if;
  insert into jdo.staff(user_id, role, display_name)
  values(account_id, medewerker_rol, medewerker_naam)
  on conflict(user_id) do update set role=excluded.role, display_name=excluded.display_name;
end $$;


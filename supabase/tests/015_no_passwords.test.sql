-- M1 (review B1): no account can hold a password.
begin;
select * from no_plan();

select throws_ok(
  $$insert into auth.users (id, email, encrypted_password)
    values ('51515151-5151-4515-8515-515151515151', 'pw@example.test', '$2a$10$abcdefghijklmnopqrstuv')$$,
  '42501', 'passwords are not used in jobnet',
  'a new account with a password is refused'
);

select lives_ok(
  $$insert into auth.users (id, email, encrypted_password)
    values ('52525252-5252-4525-8525-525252525252', 'nopw@example.test', '')$$,
  'a new account with an empty password is created'
);
select lives_ok(
  $$insert into auth.users (id, phone) values ('53535353-5353-4535-8535-535353535353', '962790000009')$$,
  'a new phone account without a password is created'
);

select throws_ok(
  $$update auth.users set encrypted_password = '$2a$10$abcdefghijklmnopqrstuv'
    where id = '52525252-5252-4525-8525-525252525252'$$,
  '42501', 'passwords are not used in jobnet',
  'setting a password later is refused'
);
select lives_ok(
  $$update auth.users set email_confirmed_at = now() where id = '52525252-5252-4525-8525-525252525252'$$,
  'other updates still work'
);

select * from finish();
rollback;

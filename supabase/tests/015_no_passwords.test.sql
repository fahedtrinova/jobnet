-- M1 (review B1): no account can hold a password. Auth writes random
-- hashes itself (admin createUser, phone code, email link), so the trigger
-- blanks the hash instead of refusing the row.
begin;
select * from no_plan();

select lives_ok(
  $$insert into auth.users (id, email, encrypted_password)
    values ('51515151-5151-4515-8515-515151515151', 'pw@example.test', '$2a$10$abcdefghijklmnopqrstuv')$$,
  'a new account with a password hash is created'
);
select is(
  (select encrypted_password from auth.users where id = '51515151-5151-4515-8515-515151515151'),
  '', 'its password hash is blanked'
);

select lives_ok(
  $$insert into auth.users (id, phone) values ('53535353-5353-4535-8535-535353535353', '962790000009')$$,
  'a new phone account without a password is created'
);
select is(
  (select coalesce(encrypted_password, '') from auth.users where id = '53535353-5353-4535-8535-535353535353'),
  '', 'it holds no password'
);

select lives_ok(
  $$update auth.users set encrypted_password = '$2a$10$abcdefghijklmnopqrstuv'
    where id = '53535353-5353-4535-8535-535353535353'$$,
  'setting a password later does not fail'
);
select is(
  (select encrypted_password from auth.users where id = '53535353-5353-4535-8535-535353535353'),
  '', 'but the hash is blanked'
);

select lives_ok(
  $$update auth.users set email_confirmed_at = now() where id = '51515151-5151-4515-8515-515151515151'$$,
  'other updates still work'
);

select * from finish();
rollback;

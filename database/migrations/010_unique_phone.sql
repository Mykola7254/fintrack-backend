-- Телефон використовується для входу, тому зберігається без пробілів і дужок та має бути унікальним
update users
set phone = replace(replace(replace(replace(phone, ' ', ''), '(', ''), ')', ''), '-', '')
where phone is not null;

-- Якщо номер повторюється, він лишається тільки в найстарішого акаунта
update users u
join (
    select phone, min(id) as keep_id
    from users
    where phone is not null
    group by phone
    having count(*) > 1
) d on u.phone = d.phone and u.id <> d.keep_id
set u.phone = null;

alter table users
    add unique key uq_users_phone (phone);

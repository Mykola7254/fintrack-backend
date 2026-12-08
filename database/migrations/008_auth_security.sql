-- Версія токенів: при зміні пароля або «вийти з усіх пристроїв» старі JWT стають недійсними
alter table users
    add column token_version int not null default 0;

-- Прив'язка акаунта Google (sub з id_token)
alter table users
    add column google_sub varchar(255) default null,
    add unique key uq_users_google_sub (google_sub);

-- Коди для «Забули пароль?»
create table password_reset_codes (
    id int auto_increment primary key,
    user_id int not null,
    code_hash varchar(255) not null,
    expires_at timestamp not null,
    attempts int not null default 0,
    used_at timestamp null default null,
    created_at timestamp default current_timestamp,
    key idx_password_reset_user (user_id),
    foreign key (user_id) references users(id) on delete cascade
);

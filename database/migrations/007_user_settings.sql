-- Налаштування з екрана «Налаштування»: тема, push-сповіщення, Face ID / Touch ID
create table user_settings (
    user_id int primary key,
    theme enum('light', 'dark', 'system') not null default 'system',
    push_notifications boolean not null default true,
    biometric_enabled boolean not null default false,
    foreign key (user_id) references users(id) on delete cascade
);

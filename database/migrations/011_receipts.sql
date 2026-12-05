-- Збережені чеки з екрана «Результат» (скан чека) і їхні позиції
create table receipts (
    id int auto_increment primary key,
    user_id int not null,
    transaction_id int default null,
    merchant varchar(100) not null,
    total decimal(12, 2) not null,
    created_at timestamp default current_timestamp,
    key idx_receipts_user_created (user_id, created_at),
    foreign key (user_id) references users(id) on delete cascade,
    foreign key (transaction_id) references transactions(id) on delete set null
);

create table receipt_items (
    id int auto_increment primary key,
    receipt_id int not null,
    name varchar(255) not null,
    price decimal(12, 2) not null,
    foreign key (receipt_id) references receipts(id) on delete cascade
);

-- Сповіщення «Чек збережено!»
alter table notifications
    modify type enum('budget_warning', 'budget_exceeded', 'goal_achieved', 'income', 'receipt_saved') not null;

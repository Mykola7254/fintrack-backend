-- Сповіщення з екрана «Сповіщення» (вкладки Бюджет / Цілі / Транзакції)
create table notifications (
    id int auto_increment primary key,
    user_id int not null,
    type enum('budget_warning', 'budget_exceeded', 'goal_achieved', 'income') not null,
    title varchar(100) not null,
    message varchar(255) not null,
    is_read boolean not null default false,
    created_at timestamp default current_timestamp,
    key idx_notifications_user_created (user_id, created_at),
    foreign key (user_id) references users(id) on delete cascade
);

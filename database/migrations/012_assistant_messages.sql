-- Історія чату з FinAI-помічником і запропоновані ним дії
create table assistant_messages (
    id int auto_increment primary key,
    user_id int not null,
    role enum('user', 'assistant') not null,
    content text not null,
    action json default null,
    action_applied_at timestamp null default null,
    created_at timestamp default current_timestamp,
    key idx_assistant_messages_user_created (user_id, created_at),
    foreign key (user_id) references users(id) on delete cascade
);

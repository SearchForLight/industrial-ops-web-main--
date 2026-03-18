alter table if exists public.user_tasks
  add column if not exists worker_id text,
  add column if not exists started_at timestamptz,
  add column if not exists finished_at timestamptz,
  add column if not exists last_heartbeat_at timestamptz,
  add column if not exists model_uri text,
  add column if not exists retry_count integer not null default 0,
  add column if not exists next_retry_at timestamptz,
  add column if not exists training_stage text,
  add column if not exists training_metrics jsonb;

create table if not exists public.task_logs (
  id bigserial primary key,
  task_id uuid not null references public.user_tasks(id) on delete cascade,
  level text not null default 'info',
  stage text,
  message text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_user_tasks_status_closed
  on public.user_tasks(task_status, is_closed);

create index if not exists idx_user_tasks_next_retry
  on public.user_tasks(next_retry_at);

create index if not exists idx_task_logs_task_created
  on public.task_logs(task_id, created_at desc);

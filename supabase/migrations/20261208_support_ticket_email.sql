-- ============================================================================
-- Support Ticket Email & Status Notification Metadata
-- ============================================================================

alter table if exists public.support_tickets
  add column if not exists email text;

alter table if exists public.support_tickets
  add column if not exists priority text default 'normal';

alter table if exists public.support_tickets
  add column if not exists assigned_to text;

alter table if exists public.support_tickets
  add column if not exists internal_note text;

alter table if exists public.support_tickets
  add column if not exists sla_due_at timestamptz;

create index if not exists idx_support_tickets_email
  on public.support_tickets (email)
  where email is not null;

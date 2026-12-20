-- Keep a monotone cursor for new deliveries only. No mail content is copied.
create table private.inbound_events (
  seq bigint generated always as identity primary key,
  mail_id uuid unique not null references public.mail_messages(id) on delete cascade
);
revoke all on private.inbound_events from public,anon,authenticated;

create function private.record_inbound_event() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Serialize sequence assignment with commit, even with simultaneous deliveries.
  perform pg_advisory_xact_lock(772900061);
  insert into private.inbound_events(mail_id) values (new.id);
  return new;
end;
$$;
revoke all on function private.record_inbound_event() from public,anon,authenticated;
create trigger record_inbound_event after insert on public.mail_messages
for each row when (new.direction='inbound') execute function private.record_inbound_event();

create function public.mail_notifications(p_after bigint)
returns table(seq bigint, id uuid, sender text, subject text)
language sql stable security definer set search_path='' as $$
  select e.seq,m.id,left(m.sender,160),left(m.subject,240)
  from private.inbound_events e join public.mail_messages m on m.id=e.mail_id
  where e.seq>p_after and m.direction='inbound' and not m.trash
  order by e.seq limit 25
$$;
revoke all on function public.mail_notifications(bigint) from public,anon,authenticated;
grant execute on function public.mail_notifications(bigint) to service_role;

-- A notification can reference a message outside the first page of results.
create or replace function public.mail_read(p_message_id uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'id', m.id, 'direction', m.direction, 'reply_to', m.reply_to, 'recipients', m.recipients,
    'message_id', m.message_id, 'mail_references', m.mail_references, 'provider_id', m.provider_id,
    'sender', m.sender, 'subject', m.subject, 'created_at', m.created_at,
    'unread', m.unread, 'starred', m.starred,
    'text_body', m.text_body, 'html_body', m.html_body,
    'attachments', coalesce(
      (select jsonb_agg(item - 'data' order by ord)
        from jsonb_array_elements(m.attachments) with ordinality as a(item, ord)), '[]'::jsonb))
  from public.mail_messages as m where m.id = p_message_id
$$;

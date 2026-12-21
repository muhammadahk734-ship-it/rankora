-- Update for existing Rankora databases: allow the 'ai' usage counter (AI reports, briefs and chat).
-- Supabase → SQL Editor → New query → paste → Run. Safe to run more than once.
alter table public.usage drop constraint if exists usage_feature_check;
alter table public.usage add constraint usage_feature_check check (feature in ('audits', 'keywords', 'pagespeed', 'ranks', 'ai'));

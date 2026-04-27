-- Tier enum
CREATE TYPE public.subscription_tier AS ENUM ('free', 'plus', 'pro');

-- Subscriptions table (one row per user)
CREATE TABLE public.subscriptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  tier public.subscription_tier NOT NULL DEFAULT 'free',
  messages_used INTEGER NOT NULL DEFAULT 0,
  period_start TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT date_trunc('month', now()),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own subscription"
  ON public.subscriptions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users insert own subscription"
  ON public.subscriptions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users update own subscription"
  ON public.subscriptions FOR UPDATE
  USING (auth.uid() = user_id);

CREATE TRIGGER update_subscriptions_updated_at
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Auto-create subscription row on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user_subscription()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.subscriptions (user_id, tier) VALUES (NEW.id, 'free')
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END; $$;

CREATE TRIGGER on_auth_user_created_subscription
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_subscription();

-- Backfill existing users
INSERT INTO public.subscriptions (user_id, tier)
SELECT id, 'free' FROM auth.users
ON CONFLICT (user_id) DO NOTHING;

-- Atomic increment with monthly reset; returns the row after change
-- and a boolean indicating whether the user is over their limit.
CREATE OR REPLACE FUNCTION public.increment_message_usage(_user_id UUID)
RETURNS TABLE (tier public.subscription_tier, messages_used INTEGER, period_start TIMESTAMP WITH TIME ZONE, limit_reached BOOLEAN)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _row public.subscriptions%ROWTYPE;
  _limit INTEGER;
  _current_period TIMESTAMP WITH TIME ZONE := date_trunc('month', now());
BEGIN
  SELECT * INTO _row FROM public.subscriptions WHERE user_id = _user_id FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.subscriptions (user_id, tier) VALUES (_user_id, 'free')
    RETURNING * INTO _row;
  END IF;

  -- Reset on new billing period
  IF _row.period_start < _current_period THEN
    _row.messages_used := 0;
    _row.period_start := _current_period;
  END IF;

  _limit := CASE _row.tier
    WHEN 'free' THEN 100
    WHEN 'plus' THEN 10000
    WHEN 'pro' THEN 50000
  END;

  IF _row.messages_used >= _limit THEN
    UPDATE public.subscriptions
      SET period_start = _row.period_start
      WHERE user_id = _user_id;
    RETURN QUERY SELECT _row.tier, _row.messages_used, _row.period_start, TRUE;
    RETURN;
  END IF;

  _row.messages_used := _row.messages_used + 1;
  UPDATE public.subscriptions
    SET messages_used = _row.messages_used,
        period_start = _row.period_start
    WHERE user_id = _user_id;

  RETURN QUERY SELECT _row.tier, _row.messages_used, _row.period_start, FALSE;
END; $$;
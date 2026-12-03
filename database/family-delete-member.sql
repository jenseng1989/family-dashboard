BEGIN;
CREATE OR REPLACE FUNCTION public.family_delete_archived_member(p_member_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  v_active boolean;
  v_account uuid;
BEGIN
  SELECT is_active INTO v_active FROM public.family_members
    WHERE id = p_member_id FOR UPDATE;
  IF NOT FOUND OR v_active IS DISTINCT FROM false THEN RETURN false; END IF;
  SELECT id INTO v_account FROM public.vardag_accounts
    WHERE family_member_id = p_member_id FOR UPDATE;
  IF FOUND THEN
    DELETE FROM public.vardag_transactions WHERE account_id = v_account;
    DELETE FROM public.vardag_earned_medals WHERE account_id = v_account;
    DELETE FROM public.vardag_completions WHERE account_id = v_account;
    DELETE FROM public.vardag_redemptions WHERE account_id = v_account;
    DELETE FROM public.vardag_assignments WHERE account_id = v_account;
    DELETE FROM public.vardag_accounts WHERE id = v_account;
  END IF;
  DELETE FROM public.family_name_days WHERE member_id = p_member_id;
  DELETE FROM public.family_members WHERE id = p_member_id AND is_active = false;
  IF NOT FOUND THEN RAISE EXCEPTION 'Familjemedlemmen kunde inte raderas'; END IF;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.family_delete_archived_member(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.family_delete_archived_member(uuid) TO service_role;
-- Radering av transaktioner krävs för den serverstyrda permanenta raderingen.
GRANT DELETE ON public.vardag_transactions TO service_role;
COMMIT;

-- Retire the remaining legacy marketplace permission-check RPCs. No current
-- Timson's LMS RLS policy references these functions.
REVOKE EXECUTE ON FUNCTION public.can_view_order(bigint)
  FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_seller_or_admin()
  FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.user_sells_in_order(bigint)
  FROM PUBLIC, anon, authenticated;

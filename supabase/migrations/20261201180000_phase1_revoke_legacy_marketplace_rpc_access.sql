-- Phase 1 security hardening: retire public access to legacy ELGE Marketplace RPCs.
-- These endpoints are not part of Timson's LMS. Keep service_role execution available
-- for controlled recovery while blocking anonymous and authenticated clients.
REVOKE EXECUTE ON FUNCTION public.create_order(uuid, text, text, text, numeric, jsonb)
  FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.admin_get_sellers()
  FROM PUBLIC, anon, authenticated;

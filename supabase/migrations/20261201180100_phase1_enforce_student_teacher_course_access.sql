-- Enforce course access inheritance for students. A student's access is the
-- union of active levels of their current primary teacher (restricted by invitation
-- levels where relevant) and separately approved, currently active admin exceptions.
CREATE OR REPLACE FUNCTION private.user_lesson_levels(p_uid uuid)
RETURNS text[]
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $function$
DECLARE
  v_all CONSTANT text[] := ARRAY[
    'Beginner-1','Beginner-2','Beginner-3',
    'Elementary-1','Elementary-2','Elementary-3',
    'Intermediate','Upper-Intermediate','Advanced',
    'French-A1','French-A2','French-B1','French-B2','French-C1','French-C2'
  ];
  v_role text;
  v_created timestamptz;
  v_levels text[] := '{}'::text[];
  v_direct_levels text[] := '{}'::text[];
  v_teacher_levels text[] := '{}'::text[];
  v_invite_levels text[];
  v_teacher_id uuid;
  v_invite_id uuid;
  v_teacher_role text;
  v_teacher_created timestamptz;
BEGIN
  IF p_uid IS NULL OR p_uid IS DISTINCT FROM (SELECT auth.uid()) THEN
    RETURN '{}'::text[];
  END IF;
  SELECT role, created_at INTO v_role, v_created
  FROM public.profiles WHERE id = p_uid;
  IF v_role IS NULL THEN RETURN '{}'::text[]; END IF;
  IF v_role = 'admin' THEN RETURN v_all; END IF;
  IF v_role = 'teacher' THEN
    SELECT approved_levels INTO v_levels
    FROM public.lesson_access_requests
    WHERE user_id = p_uid AND status = 'approved' AND payment_confirmed IS TRUE
      AND (expires_at IS NULL OR expires_at > now())
    ORDER BY reviewed_at DESC NULLS LAST LIMIT 1;
    IF coalesce(cardinality(v_levels), 0) > 0 THEN RETURN v_levels; END IF;
    IF v_created > now() - interval '7 days' THEN RETURN v_all; END IF;
    RETURN '{}'::text[];
  END IF;
  IF v_role <> 'student' THEN RETURN '{}'::text[]; END IF;

  SELECT teacher_id, invite_link_id INTO v_teacher_id, v_invite_id
  FROM public.teacher_students
  WHERE student_id = p_uid
  ORDER BY created_at DESC LIMIT 1;

  IF v_teacher_id IS NOT NULL THEN
    SELECT role, created_at INTO v_teacher_role, v_teacher_created
    FROM public.profiles WHERE id = v_teacher_id;
    IF v_teacher_role IN ('teacher','admin') THEN
      SELECT approved_levels INTO v_teacher_levels
      FROM public.lesson_access_requests
      WHERE user_id = v_teacher_id AND status = 'approved'
        AND payment_confirmed IS TRUE
        AND (expires_at IS NULL OR expires_at > now())
      ORDER BY reviewed_at DESC NULLS LAST LIMIT 1;

      IF coalesce(cardinality(v_teacher_levels), 0) = 0
         AND v_teacher_created > now() - interval '7 days' THEN
        v_teacher_levels := v_all;
      END IF;

      IF v_invite_id IS NOT NULL THEN
        SELECT levels INTO v_invite_levels
        FROM public.teacher_invite_links
        WHERE id = v_invite_id AND teacher_id = v_teacher_id;
        IF v_invite_levels IS NULL THEN
          v_teacher_levels := '{}'::text[];
        ELSE
          SELECT coalesce(array_agg(x.level ORDER BY x.ordinality), '{}'::text[])
            INTO v_teacher_levels
          FROM unnest(v_teacher_levels) WITH ORDINALITY AS x(level, ordinality)
          WHERE x.level = ANY(v_invite_levels);
        END IF;
      END IF;
    END IF;
  END IF;

  SELECT approved_levels INTO v_direct_levels
  FROM public.lesson_access_requests r
  WHERE r.user_id = p_uid AND r.status = 'approved'
    AND r.payment_confirmed IS TRUE
    AND (r.expires_at IS NULL OR r.expires_at > now())
    AND coalesce(r.admin_note, '') NOT ILIKE 'Access inherited from invitation link%'
    AND r.reviewed_by IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.profiles reviewer
      WHERE reviewer.id = r.reviewed_by AND reviewer.role = 'admin'
    )
  ORDER BY r.reviewed_at DESC NULLS LAST LIMIT 1;

  v_levels := coalesce(v_teacher_levels, '{}'::text[])
    || ARRAY(
      SELECT x.level
      FROM unnest(coalesce(v_direct_levels, '{}'::text[]))
           WITH ORDINALITY AS x(level, ordinality)
      WHERE NOT (x.level = ANY(coalesce(v_teacher_levels, '{}'::text[])))
      ORDER BY x.ordinality
    );
  RETURN v_levels;
END;
$function$;

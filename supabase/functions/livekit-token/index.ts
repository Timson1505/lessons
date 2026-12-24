import { createClient } from "npm:@supabase/supabase-js@2.89.0";
import { AccessToken } from "npm:livekit-server-sdk@2.21.0";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const respond = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return respond({ error: "Method not allowed." }, 405);
  const bearer = (req.headers.get("Authorization") || "").match(/^Bearer\s+(.+)$/i)?.[1];
  if (!bearer) return respond({ error: "Sign in to continue." }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return respond({ error: "Live Classroom is temporarily unavailable." }, 503);

  const auth = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${bearer}` } } });
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await auth.auth.getUser(bearer);
  const user = authData?.user;
  if (authError || !user) return respond({ error: "Your session is invalid or expired. Sign in again." }, 401);

  let body: { classId?: string; action?: string };
  try { body = await req.json(); } catch { return respond({ error: "Invalid request body." }, 400); }
  const classId = String(body.classId || "");
  const action = body.action || "token";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(classId)) return respond({ error: "Select a valid classroom." }, 400);
  if (!["token", "heartbeat", "leave"].includes(action)) return respond({ error: "Unsupported classroom action." }, 400);

  const [{ data: profile, error: profileError }, { data: c, error: classError }] = await Promise.all([
    admin.from("profiles").select("id,name,role").eq("id", user.id).maybeSingle(),
    admin.from("live_classes").select("id,teacher_id,title,scheduled_start,scheduled_end,status,livekit_room_name,max_participants").eq("id", classId).maybeSingle(),
  ]);
  if (profileError || !profile || !["admin", "teacher", "student"].includes(profile.role)) return respond({ error: "Your account is not authorized for Live Classroom." }, 403);
  if (classError || !c) return respond({ error: "Classroom not found." }, 404);

  const isAdmin = profile.role === "admin";
  const isTeacher = profile.role === "teacher" && c.teacher_id === user.id;
  let invited = false;
  if (profile.role === "student") {
    const { data } = await admin.from("live_class_participants").select("id")
      .eq("class_id", classId).eq("user_id", user.id).in("invitation_status", ["invited", "accepted"]).maybeSingle();
    invited = Boolean(data);
  }
  if (!isAdmin && !isTeacher && !invited) return respond({ error: "You are not invited to this classroom." }, 403);
  if (["cancelled", "completed", "missed"].includes(c.status)) return respond({ error: "This classroom is no longer available." }, 409);

  const now = new Date();
  const start = new Date(c.scheduled_start);
  const end = new Date(c.scheduled_end);
  const earliest = new Date(start.getTime() - (isTeacher || isAdmin ? 30 : 10) * 60_000);
  const latest = new Date(end.getTime() + 15 * 60_000);
  if (!isAdmin && (now < earliest || now > latest)) return respond({ error: "The classroom is not within its joining window yet." }, 403);

  if (action === "heartbeat" || action === "leave") {
    const { data: attendance } = await admin.from("live_class_attendance").select("id,last_seen_at,total_duration_seconds")
      .eq("class_id", classId).eq("user_id", user.id).maybeSingle();
    if (attendance?.id) {
      const previous = attendance.last_seen_at ? new Date(attendance.last_seen_at).getTime() : now.getTime();
      const delta = Math.max(0, Math.min(90, Math.floor((now.getTime() - previous) / 1000)));
      const update: Record<string, unknown> = {
        total_duration_seconds: (attendance.total_duration_seconds || 0) + delta,
        last_seen_at: now.toISOString(),
        updated_at: now.toISOString(),
      };
      if (action === "leave") {
        update.last_left_at = now.toISOString();
        if (now.getTime() < end.getTime() - 10 * 60_000) update.attendance_status = "left_early";
      }
      await admin.from("live_class_attendance").update(update).eq("id", attendance.id);
    }
    return respond({ ok: true });
  }

  const livekitUrl = Deno.env.get("LIVEKIT_URL");
  const livekitKey = Deno.env.get("LIVEKIT_API_KEY");
  const livekitSecret = Deno.env.get("LIVEKIT_API_SECRET");
  if (!livekitUrl || !livekitKey || !livekitSecret) {
    return respond({ error: "Video service is not configured. Add LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET to Supabase Edge Function secrets.", configurationRequired: true }, 503);
  }

  if (!isTeacher && !isAdmin) {
    const { count } = await admin.from("live_class_attendance").select("id", { count: "exact", head: true })
      .eq("class_id", classId).gte("last_seen_at", new Date(now.getTime() - 90_000).toISOString());
    if ((count || 0) >= c.max_participants) return respond({ error: "This classroom has reached its participant limit." }, 409);
  }
  if (isTeacher || isAdmin) await admin.from("live_classes").update({ status: "live", updated_at: now.toISOString() }).eq("id", classId);

  const { data: existing } = await admin.from("live_class_attendance").select("id")
    .eq("class_id", classId).eq("user_id", user.id).maybeSingle();
  const attendanceStatus = now.getTime() > start.getTime() + 5 * 60_000 ? "late" : "present";
  if (existing?.id) {
    await admin.from("live_class_attendance").update({ last_seen_at: now.toISOString(), last_left_at: null, attendance_status: attendanceStatus, updated_at: now.toISOString() }).eq("id", existing.id);
  } else {
    await admin.from("live_class_attendance").insert({ class_id: classId, user_id: user.id, first_joined_at: now.toISOString(), last_seen_at: now.toISOString(), attendance_status: attendanceStatus });
  }

  const accessToken = new AccessToken(livekitKey, livekitSecret, {
    identity: user.id, name: profile.name || user.email || "Timson's participant", ttl: 600,
  });
  accessToken.addGrant({ roomJoin: true, room: c.livekit_room_name, canPublish: true, canSubscribe: true, canPublishData: true });
  return respond({ token: await accessToken.toJwt(), serverUrl: livekitUrl, roomName: c.livekit_room_name, classTitle: c.title });
});

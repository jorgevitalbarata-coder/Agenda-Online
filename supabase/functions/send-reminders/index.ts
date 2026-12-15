import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const projectUrl = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const cronSecret = Deno.env.get("CRON_SECRET")!;
const publicKey = Deno.env.get("VAPID_PUBLIC_KEY")!;
const privateKey = Deno.env.get("VAPID_PRIVATE_KEY")!;
const subject = Deno.env.get("VAPID_SUBJECT") || "https://github.com/jorgevitalbarata-coder/Agenda-Online";

const admin = createClient(projectUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
webpush.setVapidDetails(subject, publicKey, privateKey);

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!cronSecret || req.headers.get("x-cron-secret") !== cronSecret) {
    return new Response("Unauthorized", { status: 401 });
  }

  const now = Date.now();
  const { data: items, error } = await admin
    .from("agenda_items")
    .select("id,user_id,title,category,starts_at,due_at,reminder_minutes,reminder_sent_at")
    .eq("completed", false)
    .gt("reminder_minutes", 0)
    .is("reminder_sent_at", null)
    .limit(500);

  if (error) {
    console.error("Could not load reminders", error.message);
    return Response.json({ error: "Could not load reminders" }, { status: 500 });
  }

  let sent = 0;
  let expired = 0;
  for (const item of items ?? []) {
    const due = item.starts_at || item.due_at;
    if (!due) continue;
    const fireAt = new Date(due).getTime() - Number(item.reminder_minutes) * 60_000;
    if (fireAt > now || fireAt < now - 3 * 60_000) continue;

    const { data: subscriptions, error: subError } = await admin
      .from("push_subscriptions")
      .select("id,subscription")
      .eq("user_id", item.user_id);

    if (subError || !subscriptions?.length) continue;

    const payload = JSON.stringify({
      title: item.title,
      body: "Lembrete da tua Agenda" + (item.category ? " · " + item.category : ""),
      url: "./",
    });

    let delivered = false;
    for (const sub of subscriptions) {
      try {
        await webpush.sendNotification(sub.subscription, payload);
        delivered = true;
        sent++;
      } catch (err) {
        const statusCode = (err as { statusCode?: number }).statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await admin.from("push_subscriptions").delete().eq("id", sub.id);
          expired++;
        } else {
          console.error("Push delivery failed", statusCode ?? "unknown");
        }
      }
    }

    if (delivered) {
      await admin.from("agenda_items").update({ reminder_sent_at: new Date().toISOString() }).eq("id", item.id);
    }
  }

  return Response.json({ checked: items?.length ?? 0, sent, expired });
});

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

const offsets = [7, 6, 5, 4, 3, 2, 1, 0];
const reminderLabel = (days: number) => days === 7 ? "Falta 1 semana" :
  days === 1 ? "Falta 1 dia" : days === 0 ? "É hoje" : `Faltam ${days} dias`;

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!cronSecret || req.headers.get("x-cron-secret") !== cronSecret) {
    return new Response("Unauthorized", { status: 401 });
  }

  const now = Date.now();
  const { data: items, error } = await admin
    .from("agenda_items")
    .select("id,user_id,kind,title,category,starts_at,due_at,reminder_minutes")
    .eq("completed", false)
    .gt("reminder_minutes", 0)
    .limit(1000);

  if (error) {
    console.error("Could not load reminders", error.message);
    return Response.json({ error: "Could not load reminders" }, { status: 500 });
  }

  let sent = 0;
  let expired = 0;
  let checked = 0;
  for (const item of items ?? []) {
    const due = ["task", "test", "work"].includes(item.kind) ? (item.due_at || item.starts_at) : (item.starts_at || item.due_at);
    if (!due) continue;
    const dueAt = new Date(due).getTime();
    if (!Number.isFinite(dueAt)) continue;

    const { data: subscriptions, error: subError } = await admin
      .from("push_subscriptions")
      .select("id,subscription")
      .eq("user_id", item.user_id);
    if (subError || !subscriptions?.length) continue;

    for (const days of offsets) {
      const fireAt = dueAt - days * 86_400_000;
      if (fireAt > now || fireAt < now - 3 * 60_000) continue;
      checked++;

      // Reserva o aviso antes do envio para impedir duplicados em execuções concorrentes.
      const reservation = await admin
        .from("agenda_reminder_deliveries")
        .insert({ item_id: item.id, user_id: item.user_id, due_at: due, days_before: days })
        .select("id")
        .maybeSingle();
      if (reservation.error || !reservation.data) continue;

      const payload = JSON.stringify({
        title: item.title,
        body: reminderLabel(days) + " · " + (item.category || "Pessoal"),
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

      // Se nenhum dispositivo recebeu, remove a reserva para permitir nova tentativa.
      if (!delivered) {
        await admin.from("agenda_reminder_deliveries").delete().eq("id", reservation.data.id);
      }
    }
  }

  return Response.json({ checked: items?.length ?? 0, reminderChecks: checked, sent, expired });
});

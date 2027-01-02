import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "node:crypto";
import * as webpush from "web-push";

function validSecret(received: string, expected: string) {
  const a = Buffer.from(received);
  const b = Buffer.from(expected);

  return a.length === b.length && timingSafeEqual(a, b);
}

function validEndpoint(endpoint: string) {
  try {
    const url = new URL(endpoint);

    const allowedHosts = [
      "fcm.googleapis.com",
      "updates.push.services.mozilla.com",
      "web.push.apple.com",
      "notify.windows.com",
    ];

    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      allowedHosts.some(
        (host) =>
          url.hostname === host ||
          url.hostname.endsWith("." + host)
      )
    );
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  try {
    const secret = process.env.PUSH_WEBHOOK_SECRET;

    const received =
      request.headers.get("x-khidmah-push-secret") || "";

    if (!secret) {
      return NextResponse.json(
        { error: "إعدادات الإرسال غير مكتملة." },
        { status: 503 }
      );
    }

    if (!validSecret(received, secret)) {
      return NextResponse.json(
        { error: "غير مصرح." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const notificationId = body?.record?.id;

    if (
      body?.type !== "INSERT" ||
      body?.schema !== "public" ||
      body?.table !== "notifications" ||
      typeof notificationId !== "string" ||
      !/^[a-zA-Z0-9-]{1,128}$/.test(notificationId)
    ) {
      return NextResponse.json(
        { error: "بيانات الإشعار غير صالحة." },
        { status: 400 }
      );
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SECRET_KEY!,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    const {
      data: notification,
      error: notificationError,
    } = await supabase
      .from("notifications")
      .select("id, user_id")
      .eq("id", notificationId)
      .maybeSingle();

    if (notificationError) {
      return NextResponse.json(
        { error: "تعذر تحميل الإشعار." },
        { status: 500 }
      );
    }

    if (!notification) {
      return NextResponse.json({
        success: true,
        sent: 0,
      });
    }

    const { data: subscriptions, error } =
      await supabase
        .from("push_subscriptions")
        .select(
          "id, endpoint, p256dh, auth, updated_at"
        )
        .eq("user_id", notification.user_id);

    if (error) {
      return NextResponse.json(
        { error: "تعذر تحميل الاشتراكات." },
        { status: 500 }
      );
    }

    if (!subscriptions?.length) {
      return NextResponse.json({
        success: true,
        sent: 0,
      });
    }

    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT!,
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
      process.env.VAPID_PRIVATE_KEY!
    );

    const payload = JSON.stringify({
      title: "خِدمة",
      body: "لديك إشعار جديد. افتح خِدمة للاطلاع عليه.",
    });

    let sent = 0;
    let expired = 0;
    let failed = 0;

    for (
      let i = 0;
      i < subscriptions.length;
      i += 10
    ) {
      await Promise.all(
        subscriptions.slice(i, i + 10).map(
          async (subscription) => {
            if (!validEndpoint(subscription.endpoint)) {
              failed++;
              return;
            }

            try {
              await webpush.sendNotification(
                {
                  endpoint: subscription.endpoint,
                  keys: {
                    p256dh: subscription.p256dh,
                    auth: subscription.auth,
                  },
                },
                payload,
                {
                  TTL: 300,
                  timeout: 10000,
                }
              );

              sent++;
            } catch (pushError) {
              const status =
                typeof pushError === "object" &&
                pushError !== null &&
                "statusCode" in pushError
                  ? Number(pushError.statusCode)
                  : 0;

              if (status === 404 || status === 410) {
                const { error: deleteError } =
                  await supabase
                    .from("push_subscriptions")
                    .delete()
                    .eq("id", subscription.id)
                    .eq(
                      "user_id",
                      notification.user_id
                    )
                    .eq(
                      "updated_at",
                      subscription.updated_at
                    );

                if (deleteError) {
                  failed++;
                } else {
                  expired++;
                }
              } else {
                failed++;
              }
            }
          }
        )
      );
    }

    return NextResponse.json(
      {
        success: failed === 0,
        sent,
        expired,
        failed,
      },
      {
        status: failed > 0 ? 502 : 200,
      }
    );
  } catch {
    return NextResponse.json(
      { error: "تعذر إرسال الإشعار." },
      { status: 500 }
    );
  }
}
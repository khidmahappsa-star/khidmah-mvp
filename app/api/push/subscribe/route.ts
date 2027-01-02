import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";


export async function POST(request: NextRequest) {
  try {
    const authorization = request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "يجب تسجيل الدخول أولاً." },
        { status: 401 }
      );
    }

    const token = authorization.slice(7);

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
      data: { user },
      error: userError,
    } = await supabase.auth.getUser(token);

    if (userError || !user) {
      return NextResponse.json(
        { error: "جلسة تسجيل الدخول غير صالحة." },
        { status: 401 }
      );
    }

    const subscription = await request.json();

    const endpoint = subscription?.endpoint;
    const p256dh = subscription?.keys?.p256dh;
    const auth = subscription?.keys?.auth;

    if (
      typeof endpoint !== "string" ||
      typeof p256dh !== "string" ||
      typeof auth !== "string" ||
      !endpoint ||
      !p256dh ||
      !auth ||
      endpoint.length > 4096 ||
      p256dh.length > 256 ||
      auth.length > 256
    ) {
      return NextResponse.json(
        { error: "بيانات الاشتراك غير مكتملة." },
        { status: 400 }
      );
    }

    let url: URL;

    try {
      url = new URL(endpoint);
    } catch {
      return NextResponse.json(
        { error: "عنوان الاشتراك غير صالح." },
        { status: 400 }
      );
    }

    const allowedHosts = [
      "fcm.googleapis.com",
      "updates.push.services.mozilla.com",
      "web.push.apple.com",
      "notify.windows.com",
    ];

    const allowed = allowedHosts.some(
      (host) =>
        url.hostname === host ||
        url.hostname.endsWith("." + host)
    );

    if (
      url.protocol !== "https:" ||
      !allowed ||
      url.username ||
      url.password ||
      url.port
    ) {
      return NextResponse.json(
        { error: "مزود الإشعارات غير مدعوم." },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from("push_subscriptions")
      .upsert(
        {
          user_id: user.id,
          endpoint,
          p256dh,
          auth,
          updated_at: new Date().toISOString(),
        },
        {
          onConflict: "endpoint",
        }
      );

    if (error) {
      return NextResponse.json(
        { error: "تعذر حفظ اشتراك الإشعارات." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "تم تفعيل إشعارات الجوال بنجاح.",
    });
  } catch {
    return NextResponse.json(
      { error: "حدث خطأ، يرجى المحاولة مرة أخرى." },
      { status: 500 }
    );
  }
}
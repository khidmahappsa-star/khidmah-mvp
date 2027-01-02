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

    const body = await request.json();
    const endpoint = body?.endpoint;

    if (
      typeof endpoint !== "string" ||
      !endpoint ||
      endpoint.length > 4096
    ) {
      return NextResponse.json(
        { error: "بيانات الاشتراك غير صالحة." },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from("push_subscriptions")
      .delete()
      .eq("user_id", user.id)
      .eq("endpoint", endpoint);

    if (error) {
      return NextResponse.json(
        { error: "تعذر إلغاء اشتراك الإشعارات." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "تم إلغاء اشتراك إشعارات الجهاز.",
    });
  } catch {
    return NextResponse.json(
      { error: "حدث خطأ، يرجى المحاولة مرة أخرى." },
      { status: 500 }
    );
  }
}
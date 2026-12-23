"use client";

import { useState } from "react";
import { createClient } from "@supabase/supabase-js";
import Link from "next/link";

export default function LoginPage() {
  const [isSignup, setIsSignup] = useState(false);
  const [role, setRole] = useState<"customer" | "provider">("customer");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
      );

      if (isSignup) {
        if (!fullName.trim()) {
          setMessage("يرجى كتابة الاسم الكامل.");
          return;
        }

        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: "https://khidmah-tau.vercel.app",
            data: {
              full_name: fullName.trim(),
              role: role,
            },
          },
        });

        if (error) {
          setMessage("تعذر إنشاء الحساب. " + error.message);
        } else if (data.session) {
          window.location.href = "/";
        } else {
          setMessage(
            "تم إرسال طلب التسجيل. يرجى التحقق من البريد الإلكتروني لتأكيد الحساب."
          );
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          setMessage(
            "تعذر تسجيل الدخول. تأكد من البريد الإلكتروني وكلمة المرور وتفعيل الحساب."
          );
        } else {
          window.location.href = "/";
        }
      }
    } catch {
      setMessage("تعذر إكمال العملية. حاول مرة أخرى.");
    } finally {
      setLoading(false);
    }
  }

  const inputStyle =
    "w-full mt-2 border border-[#C9A227] rounded-xl p-3 bg-[#F5F0E6] text-[#123D32] outline-none focus:ring-2 focus:ring-[#C9A227]";

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#F5F0E6] flex items-center justify-center p-6"
    >
      <div className="w-full max-w-md bg-[#FFFCF5] rounded-3xl shadow-xl overflow-hidden border-2 border-[#C9A227]">

        <div className="bg-[#123D32] text-center p-8 border-b-2 border-[#C9A227]">
          <h1 className="text-5xl font-bold text-[#D4AF37]">
            خِدمة
          </h1>

          <p className="text-[#F5F0E6] mt-3">
            خدماتك أقرب إليك
          </p>
        </div>

        <div className="p-8">

          {!isSignup && (
            <h2 className="text-2xl font-bold text-center text-[#123D32] mb-6">
              تسجيل الدخول
            </h2>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">

            {isSignup && (
              <>
                <p className="text-center font-bold text-[#123D32]">
                  اختر نوع حسابك
                </p>

                <div className="grid grid-cols-2 gap-3">

                  <button
                    type="button"
                    aria-pressed={role === "customer"}
                    onClick={() => setRole("customer")}
                    className={`border-2 border-[#C9A227] rounded-2xl p-4 transition-colors ${
                      role === "customer"
                        ? "bg-[#123D32] text-[#F5F0E6]"
                        : "bg-[#F5F0E6] text-[#123D32]"
                    }`}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#C9A227"
                      strokeWidth="1.6"
                      className="w-9 h-9 mx-auto mb-2"
                      aria-hidden="true"
                    >
                      <circle cx="12" cy="7" r="4" />
                      <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
                    </svg>

                    <span className="block font-bold">
                      عميل
                    </span>

                    <span className="block text-xs mt-2">
                      أبحث عن خدمة
                    </span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={role === "provider"}
                    onClick={() => setRole("provider")}
                    className={`border-2 border-[#C9A227] rounded-2xl p-4 transition-colors ${
                      role === "provider"
                        ? "bg-[#123D32] text-[#F5F0E6]"
                        : "bg-[#F5F0E6] text-[#123D32]"
                    }`}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#C9A227"
                      strokeWidth="1.6"
                      className="w-9 h-9 mx-auto mb-2"
                      aria-hidden="true"
                    >
                      <rect
                        x="3"
                        y="7"
                        width="18"
                        height="14"
                        rx="2"
                      />
                      <path d="M8 7V4h8v3M3 12h18" />
                    </svg>

                    <span className="block font-bold">
                      مقدم خدمة
                    </span>

                    <span className="block text-xs mt-2">
                      أرغب في تقديم خدماتي
                    </span>
                  </button>

                </div>

                <label className="block text-[#123D32] font-medium">
                  الاسم الكامل

                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="الاسم الكامل"
                    autoComplete="name"
                    required
                    className={inputStyle}
                  />
                </label>
              </>
            )}

            <label className="block text-[#123D32] font-medium">
              البريد الإلكتروني

              <input
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@email.com"
                autoComplete="email"
                required
                className={inputStyle}
              />
            </label>

            <label className="block text-[#123D32] font-medium">
              كلمة المرور

              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="كلمة المرور"
                autoComplete={
                  isSignup ? "new-password" : "current-password"
                }
                minLength={isSignup ? 8 : undefined}
                required
                className={inputStyle}
              />
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#123D32] border-2 border-[#C9A227] text-[#F5F0E6] rounded-xl p-3 font-bold disabled:opacity-50 transition-colors hover:bg-[#1C5143]"
            >
              {loading
                ? "جاري التحميل..."
                : isSignup
                ? "إنشاء الحساب"
                : "تسجيل الدخول"}
            </button>

          </form>

          {message && (
            <p
              role="status"
              className="mt-4 p-3 rounded-xl bg-[#F5F0E6] border border-[#C9A227] text-center text-sm text-[#123D32]"
            >
              {message}
            </p>
          )}

          <div className="my-5 flex items-center gap-4">
            <div className="flex-1 h-px bg-[#C9A227]" />
            <span className="text-[#123D32]">أو</span>
            <div className="flex-1 h-px bg-[#C9A227]" />
          </div>

          <button
            type="button"
            disabled
            className="w-full border border-[#C9A227] text-[#123D32] rounded-xl p-3 bg-[#F5F0E6] cursor-not-allowed"
          >
            الدخول برقم الجوال — قريبًا
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setIsSignup(!isSignup);
              setMessage("");
            }}
            className="w-full mt-5 border border-[#C9A227] rounded-xl p-3 text-[#123D32] bg-[#F5F0E6] font-bold hover:bg-[#E8DFCD]"
          >
            {isSignup
              ? "لديك حساب؟ تسجيل الدخول"
              : "ليس لديك حساب؟ سجل الآن"}
          </button>

          <Link
            href="/"
            className="block w-full mt-5 text-center border border-[#C9A227] rounded-xl p-3 text-[#123D32] bg-[#F5F0E6] hover:bg-[#E8DFCD]"
          >
            العودة للصفحة الرئيسية
          </Link>

        </div>
      </div>
    </main>
  );
}
"use client";

import { useState } from "react";
import { createClient } from "@supabase/supabase-js";
import Link from "next/link";

export default function LoginPage() {
  const [isSignup, setIsSignup] = useState(false);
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
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });

        if (error) {
          setMessage("تعذر إنشاء الحساب. " + error.message);
        } else if (data.session) {
          window.location.href = "/";
        } else {
          setMessage(
            "تم إرسال طلب التسجيل. تحققي من بريدك الإلكتروني لتأكيد الحساب."
          );
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          setMessage(
            "تعذر تسجيل الدخول. تأكدي من البريد الإلكتروني وكلمة المرور وتفعيل الحساب."
          );
        } else {
          window.location.href = "/";
        }
      }
    } catch {
      setMessage(
        "تعذر إكمال العملية. حاولي مرة أخرى."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#F5F0E6] flex items-center justify-center p-6"
    >
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl overflow-hidden border-2 border-[#C9A227]">

        <div className="bg-[#123D32] text-center p-8 border-b-2 border-[#C9A227]">
          <h1 className="text-5xl font-bold text-[#D4AF37]">
            خِدمة
          </h1>

          <p className="text-white mt-3">
            خدماتك أقرب إليك
          </p>
        </div>

        <div className="p-8">

          <h2 className="text-2xl font-bold text-center text-[#123D32] mb-8">
            {isSignup ? "إنشاء حساب جديد" : "تسجيل الدخول"}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-5">

            <label className="block text-[#123D32]">
              البريد الإلكتروني

              <input
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@email.com"
                autoComplete="email"
                required
                className="w-full mt-2 border border-[#C9A227] rounded-xl p-3 text-gray-900 outline-none focus:ring-2 focus:ring-[#C9A227]"
              />
            </label>

            <label className="block text-[#123D32]">
              كلمة المرور

              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="كلمة المرور"
                autoComplete={
                  isSignup ? "new-password" : "current-password"
                }
                minLength={8}
                required
                className="w-full mt-2 border border-[#C9A227] rounded-xl p-3 text-gray-900 outline-none focus:ring-2 focus:ring-[#C9A227]"
              />
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#123D32] border-2 border-[#C9A227] text-white rounded-xl p-3 font-bold disabled:opacity-50 transition-colors hover:bg-[#1C5143]"
            >
              {loading
                ? "جاري التحميل..."
                : isSignup
                ? "إنشاء الحساب"
                : "دخول"}
            </button>

          </form>

          {message && (
            <p
              role="status"
              className="mt-4 text-center text-sm text-[#123D32]"
            >
              {message}
            </p>
          )}

          <div className="my-5 flex items-center gap-4">
            <div className="flex-1 h-px bg-[#C9A227]" />
            <span className="text-gray-500">أو</span>
            <div className="flex-1 h-px bg-[#C9A227]" />
          </div>

          <button
            type="button"
            disabled
            className="w-full border border-[#C9A227] text-[#123D32] rounded-xl p-3 bg-[#FAF8F2] cursor-not-allowed"
          >
            الدخول برقم الجوال — قريبًا
          </button>

          <button
            type="button"
            onClick={() => {
              setIsSignup(!isSignup);
              setMessage("");
            }}
            className="w-full mt-5 border border-[#C9A227] rounded-xl p-3 text-[#123D32] font-bold hover:bg-[#F5F0E6]"
          >
            {isSignup
              ? "لديك حساب؟ تسجيل الدخول"
              : "ليس لديك حساب؟ سجل الآن"}
          </button>

          <Link
            href="/"
            className="block w-full mt-5 text-center border border-[#C9A227] rounded-xl p-3 text-[#123D32] hover:bg-[#F5F0E6]"
          >
            العودة للصفحة الرئيسية
          </Link>

        </div>
      </div>
    </main>
  );
}
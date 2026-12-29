"use client";

import { useState, useEffect, type FormEvent } from "react";
import { createClient } from "@supabase/supabase-js";

export default function ResetPasswordPage() {
  const [supabase] = useState(() =>
    createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
    )
  );

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (event === "PASSWORD_RECOVERY" && session) {
          setRecovery(true);
          setMessage("");
        }
      }
    );

    return () => data.subscription.unsubscribe();
  }, [supabase]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      if (recovery) {
        if (password !== confirmPassword) {
          setMessage("كلمتا المرور غير متطابقتين.");
          return;
        }

        const { error } = await supabase.auth.updateUser({
          password
        });

        if (error) {
          setMessage("تعذر تغيير كلمة المرور. حاولي مرة أخرى.");
          return;
        }

        await supabase.auth.signOut();
        setDone(true);
        setPassword("");
        setConfirmPassword("");
        setMessage("تم تغيير كلمة المرور بنجاح.");
      } else {
        const { error } =
          await supabase.auth.resetPasswordForEmail(
            email.trim(),
            {
              redirectTo:
                window.location.origin + "/reset-password"
            }
          );

        if (error) {
          setMessage("تعذر إرسال الرابط. حاولي لاحقًا.");
          return;
        }

        setMessage(
          "إذا كان البريد مسجلًا لدينا، سيصلك رابط استعادة كلمة المرور."
        );
      }
    } catch {
      setMessage("حدث خطأ. يرجى المحاولة مرة أخرى.");
    } finally {
      setLoading(false);
    }
  }

  const inputStyle =
    "w-full rounded-xl border border-[#B89A46] bg-white px-4 py-3 outline-none focus:ring-2 focus:ring-[#B89A46]";

  const buttonStyle =
    "w-full rounded-xl border border-[#B89A46] px-4 py-3 font-bold";

  return (
    <main
      dir="rtl"
      className="flex min-h-screen items-center justify-center bg-[#F5F2EA] p-4 text-[#163328]"
    >
      <section className="w-full max-w-md overflow-hidden rounded-3xl border border-[#B89A46] bg-[#FAF8F2] shadow-lg">

        <header className="bg-[#163328] p-8 text-center">
          <h1 className="text-4xl font-bold text-[#D4B354]">
            خِدمة
          </h1>
          <p className="mt-3 text-white">
            خدماتك أقرب إليك
          </p>
        </header>

        <div className="space-y-5 p-6">
          <h2 className="text-center text-2xl font-bold">
            {done
              ? "تم تغيير كلمة المرور"
              : recovery
              ? "تعيين كلمة مرور جديدة"
              : "استعادة كلمة المرور"}
          </h2>

          {!done && (
            <form
              onSubmit={handleSubmit}
              className="space-y-4"
            >
              {recovery ? (
                <>
                  <label className="block space-y-2">
                    <span>كلمة المرور الجديدة</span>
                    <input
                      required
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      className={inputStyle}
                    />
                  </label>

                  <label className="block space-y-2">
                    <span>تأكيد كلمة المرور</span>
                    <input
                      required
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      value={confirmPassword}
                      onChange={e =>
                        setConfirmPassword(e.target.value)
                      }
                      className={inputStyle}
                    />
                  </label>
                </>
              ) : (
                <>
                  <p className="text-center text-sm">
                    أدخل بريدك الإلكتروني لإرسال رابط استعادة كلمة المرور.
                  </p>

                  <label className="block space-y-2">
                    <span>البريد الإلكتروني</span>
                    <input
                      required
                      dir="ltr"
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      className={inputStyle}
                      placeholder="example@mail.com"
                    />
                  </label>
                </>
              )}

              <button
                disabled={loading}
                className={`${buttonStyle} bg-[#163328] text-[#D4B354] disabled:opacity-50`}
              >
                {loading
                  ? "يرجى الانتظار..."
                  : recovery
                  ? "حفظ كلمة المرور الجديدة"
                  : "إرسال رابط الاستعادة"}
              </button>
            </form>
          )}

          {message && (
            <p
              role="status"
              className="rounded-xl border border-[#B89A46] p-3 text-center text-sm"
            >
              {message}
            </p>
          )}

          <a
            href="/login"
            className={`${buttonStyle} block text-center`}
          >
            العودة إلى تسجيل الدخول
          </a>

          <a
            href="/"
            className={`${buttonStyle} block text-center`}
          >
            العودة إلى الصفحة الرئيسية
          </a>
        </div>
      </section>
    </main>
  );
} 
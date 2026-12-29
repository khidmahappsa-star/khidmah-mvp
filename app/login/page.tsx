"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@supabase/supabase-js";

type Role = "customer" | "provider";
type Step = "choose" | "provider" | "signup" | "login";
type ProviderType = "individual" | "establishment" | "company";

const providerTypes = [
  { id: "individual", name: "فرد", commission: "8%", deposit: "50 ريال", payout: "خلال 24 ساعة" },
  { id: "establishment", name: "مؤسسة", commission: "10%", deposit: "100 ريال", payout: "أسبوعيًا" },
  { id: "company", name: "شركة", commission: "10%", deposit: "100 ريال", payout: "أسبوعيًا" }
] as const;

export default function LoginPage() {
  const [step, setStep] = useState<Step>("choose");
  const [role, setRole] = useState<Role | null>(null);
  const [providerType, setProviderType] = useState<ProviderType | null>(null);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const inputStyle = "w-full rounded-xl border border-[#B89A46] bg-white px-4 py-3 outline-none focus:ring-2 focus:ring-[#B89A46]";
  const buttonStyle = "w-full rounded-xl border border-[#B89A46] px-4 py-3 font-bold";

  function changeStep(next: Step) {
    setMessage("");
    setPassword("");
    setStep(next);

    if (next === "choose") {
      setRole(null);
      setProviderType(null);
    }
  }

  function chooseRole(value: Role) {
    setRole(value);
    setProviderType(null);
    setMessage("");
    setStep(value === "provider" ? "provider" : "signup");
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (step !== "signup" && step !== "login") return;

    if (step === "signup" && (!role || (role === "provider" && !providerType))) {
      setMessage("يرجى اختيار نوع الحساب.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
      );

      if (step === "signup") {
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
              role,
              provider_type: role === "provider" ? providerType : null
            }
          }
        });

        if (error) {
          setMessage(error.message);
          return;
        }

        if (data.session) {
          window.location.assign("/");
          return;
        }

        setPassword("");
        setMessage("تحقق من بريدك الإلكتروني واضغط على رابط تأكيد الحساب.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password
        });

        if (error) {
          setMessage("تعذر تسجيل الدخول. تحقق من بيانات الحساب وتأكيد البريد الإلكتروني.");
          return;
        }

        window.location.assign("/");
      }
    } catch {
      setMessage("حدث خطأ. يرجى المحاولة مرة أخرى.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main dir="rtl" className="flex min-h-screen items-center justify-center bg-[#F5F2EA] p-4 text-[#163328]">
      <section className="w-full max-w-md overflow-hidden rounded-3xl border border-[#B89A46] bg-[#FAF8F2] shadow-lg">

        <header className="bg-[#163328] p-8 text-center">
          <h1 className="text-4xl font-bold text-[#D4B354]">خِدمة</h1>
          <p className="mt-3 text-white">خدماتك أقرب إليك</p>
        </header>

        <div className="space-y-5 p-6">

          {step === "choose" ? (
            <>
              <h2 className="text-center text-2xl font-bold">اختر نوع حسابك</h2>

              <button
                type="button"
                onClick={() => chooseRole("customer")}
                className="w-full rounded-2xl border border-[#B89A46] p-6 text-center hover:bg-[#EEE9DB]"
              >
                <span className="block text-xl font-bold">عميل</span>
                <span className="mt-2 block text-sm">أبحث عن الخدمات وأرغب في حجزها</span>
              </button>

              <button
                type="button"
                onClick={() => chooseRole("provider")}
                className="w-full rounded-2xl border border-[#B89A46] p-6 text-center hover:bg-[#EEE9DB]"
              >
                <span className="block text-xl font-bold">مقدم خدمة</span>
                <span className="mt-2 block text-sm">أرغب في عرض خدماتي واستقبال الطلبات</span>
              </button>

              <button onClick={() => changeStep("login")} className={buttonStyle}>
                لديك حساب بالفعل؟ تسجيل الدخول
              </button>
            </>
          ) : step === "provider" ? (
            <>
              <h2 className="text-center text-2xl font-bold">اختر نوع مقدم الخدمة</h2>

              {providerTypes.map(item => (
                <div key={item.id} className="overflow-hidden rounded-2xl border border-[#B89A46]">

                  <button
                    type="button"
                    aria-expanded={providerType === item.id}
                    onClick={() => setProviderType(providerType === item.id ? null : item.id)}
                    className="flex w-full items-center justify-between p-5 text-xl font-bold hover:bg-[#EEE9DB]"
                  >
                    {item.name}
                    <span>{providerType === item.id ? "−" : "+"}</span>
                  </button>

                  {providerType === item.id && (
                    <div className="space-y-4 border-t border-[#B89A46] p-5 text-sm">

                      <div className="flex justify-between">
                        <span>عمولة المنصة</span>
                        <strong>{item.commission}</strong>
                      </div>

                      <div className="flex justify-between">
                        <span>العربون</span>
                        <strong>{item.deposit}</strong>
                      </div>

                      <div className="flex justify-between">
                        <span>تحويل المستحقات</span>
                        <strong>{item.payout}</strong>
                      </div>

                      <div className="flex justify-between">
                        <span>الاشتراك الشهري</span>
                        <strong>مجاني حاليًا</strong>
                      </div>

                      <button
                        type="button"
                        onClick={() => changeStep("signup")}
                        className={`${buttonStyle} bg-[#163328] text-[#D4B354]`}
                      >
                        متابعة التسجيل
                      </button>

                    </div>
                  )}
                </div>
              ))}

              <button onClick={() => changeStep("choose")} className={buttonStyle}>
                رجوع
              </button>
            </>
          ) : (
            <>
              <h2 className="text-center text-2xl font-bold">
                {step === "signup" ? "إكمال التسجيل" : "تسجيل الدخول"}
              </h2>

              {step === "signup" && (
                <div className="flex items-center justify-between rounded-xl border border-[#B89A46] p-3">
                  <strong>
                    {role === "provider"
                      ? `مقدم خدمة - ${providerTypes.find(item => item.id === providerType)?.name ?? ""}`
                      : "عميل"}
                  </strong>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => changeStep(role === "provider" ? "provider" : "choose")}
                    className="text-sm underline"
                  >
                    تغيير
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">

                {step === "signup" && (
                  <label className="block space-y-2">
                    <span>الاسم الكامل</span>
                    <input required value={fullName} onChange={e => setFullName(e.target.value)} className={inputStyle} />
                  </label>
                )}

                <label className="block space-y-2">
                  <span>البريد الإلكتروني</span>
                  <input required dir="ltr" type="email" value={email} onChange={e => setEmail(e.target.value)} className={inputStyle} placeholder="example@mail.com" />
                </label>

                <label className="block space-y-2">
                  <span>كلمة المرور</span>
                  <input required type="password" minLength={step === "signup" ? 6 : undefined} value={password} onChange={e => setPassword(e.target.value)} className={inputStyle} />
                </label>

                <button disabled={loading} className={`${buttonStyle} bg-[#163328] text-[#D4B354] disabled:opacity-50`}>
                  {loading ? "يرجى الانتظار..." : step === "signup" ? "إنشاء الحساب" : "تسجيل الدخول"}
                </button>

              </form>
{step === "login" && (
  <a
    href="/reset-password"
    className={`${buttonStyle} block text-center`}
  >
    نسيت كلمة المرور؟
  </a>
)}
              {message && (
                <p role="status" className="rounded-xl border border-[#B89A46] p-3 text-center text-sm">
                  {message}
                </p>
              )}

              <div className="flex items-center gap-3 text-sm">
                <span className="h-px flex-1 bg-[#B89A46]" />
                أو
                <span className="h-px flex-1 bg-[#B89A46]" />
              </div>

              <button disabled className={`${buttonStyle} opacity-50`}>
                الدخول برقم الجوال — قريبًا
              </button>

              <button
                disabled={loading}
                onClick={() => changeStep(step === "login" ? "choose" : "login")}
                className={buttonStyle}
              >
                {step === "login" ? "ليس لديك حساب؟ سجل الآن" : "لديك حساب بالفعل؟ تسجيل الدخول"}
              </button>
            </>
          )}

          <a href="/" className={`${buttonStyle} block text-center`}>
            العودة إلى الصفحة الرئيسية
          </a>

        </div>
      </section>
    </main>
  );
}
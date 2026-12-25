"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { createClient, type User, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

export function getClient() {
  if (!client) {
    client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
    );
  }
  return client;
}

type AccountRole = "customer" | "provider" | null;

export default function AuthControls({
  role,
  onRoleChange,
}: {
  role: AccountRole;
  onRoleChange: (role: AccountRole) => void;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: PointerEvent) {
      if (
        accountRef.current &&
        !accountRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handleClickOutside);

    return () => {
      document.removeEventListener("pointerdown", handleClickOutside);
    };
  }, []);
  useEffect(() => {
    const supabase = getClient();

    const { data } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
        setLoading(false);
        if (!session) setOpen(false);
      }
    );

    return () => data.subscription.unsubscribe();
  }, []);

  const userId = user?.id;

  useEffect(() => {
    let active = true;
    onRoleChange(null);

    if (!userId) return;

    async function loadRole() {
      try {
        const { data, error } = await getClient()
          .from("account_profiles")
          .select("role")
          .eq("id", userId)
          .maybeSingle();

        if (!active) return;

        if (!error && (data?.role === "customer" || data?.role === "provider")) {
          onRoleChange(data.role);
        }
      } catch {
        if (active) onRoleChange(null);
      }
    }

    void loadRole();

    return () => {
      active = false;
    };
  }, [userId, onRoleChange]);

  async function logout() {
    setBusy(true);
    setMessage("");

    try {
      const { error } = await getClient().auth.signOut({
        scope: "local",
      });

      if (error) {
        setMessage("تعذر إكمال تسجيل الخروج.");
      } else {
        setOpen(false);
      }
    } catch {
      setMessage("حدث خطأ. حاولي مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  const buttonStyle =
    "rounded-xl border border-[#B88B1E] bg-[#FBF8F3] px-4 py-2 text-sm font-bold text-[#0F2E22] hover:bg-[#F1E9D8]";

  if (loading) return null;

  if (!user) {
    return (
      <Link href="/login" className={buttonStyle}>
        تسجيل الدخول
      </Link>
    );
  }

  return (
<div ref={accountRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={buttonStyle}
      >
        حسابي
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-3 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#D4AF37] bg-[#FBF8F3] p-4 shadow-xl">
   <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="إغلاق"
            className="absolute left-3 top-2 text-xl text-gray-500"
          >
            ×
          </button>       
          <p className="font-bold text-[#0F2E22]">
            مرحباً، {user.user_metadata?.full_name || "بك في خِدمة"}
          </p>

          <p className="mt-2 rounded-lg border border-[#D4AF37] px-3 py-2 text-sm font-bold">
            {role === "provider" ? "مقدم خدمة" : role === "customer" ? "عميل" : "نوع الحساب غير محدد"}
          </p>
          <p dir="ltr" className="mt-2 break-all text-xs text-[#3E5248]">
            {user.email}
          </p>

          <button
            type="button"
            disabled={busy}
            onClick={logout}
            className="mt-4 w-full rounded-xl border border-[#D4AF37] bg-[#0F2E22] py-2.5 text-sm font-bold text-[#E8C863] disabled:opacity-50"
          >
            {busy ? "جاري تسجيل الخروج..." : "تسجيل الخروج"}
          </button>

          {message && (
            <p className="mt-2 text-xs" role="alert">{message}</p>
          )}
        </div>
      )}
    </div>
  );
}
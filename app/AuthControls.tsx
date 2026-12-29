"use client";

import {
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  createClient,
  type User,
  type SupabaseClient,
} from "@supabase/supabase-js";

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
type Panel = "account" | "notifications" | null;

type Notification = {
  id: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
};

const buttonStyle =
  "rounded-xl border border-[#B88B1E] bg-[#FBF8F3] px-4 py-2 text-sm font-bold text-[#0F2E22] hover:bg-[#F1E9D8] disabled:opacity-50";

function SharedPanel({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      role="region"
      aria-label={title}
      dir="rtl"
      className="fixed inset-x-4 top-24 z-50 max-h-[75vh] overflow-y-auto rounded-2xl border border-[#D4AF37] bg-[#FBF8F3] p-4 shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-3 sm:w-80 sm:max-w-[calc(100vw-2rem)]"
    >
      <div className="mb-4 flex items-center justify-between border-b border-[#D4AF37]/40 pb-3">
        <h3 className="font-bold text-[#0F2E22]">
          {title}
        </h3>

        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4AF37] text-xl text-[#0F2E22] hover:bg-[#F1E9D8]"
        >
          ×
        </button>
      </div>

      {children}
    </div>
  );
}

export default function AuthControls({
  role,
  onRoleChange,
}: {
  role: AccountRole;
  onRoleChange: (role: AccountRole) => void;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [panel, setPanel] = useState<Panel>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const [notifications, setNotifications] =
    useState<Notification[]>([]);

  const [notificationsLoading, setNotificationsLoading] =
    useState(true);

  const [notificationError, setNotificationError] =
    useState("");

  const [reading, setReading] = useState(false);

  const accountRef = useRef<HTMLDivElement>(null);
  const readingRef = useRef(false);

  const userId = user?.id;

  const unreadCount = notifications.filter(
    (n) => !n.is_read
  ).length;

  function closePanel() {
    setPanel(null);
  }

  function togglePanel(next: Panel) {
    setPanel((current) =>
      current === next ? null : next
    );
  }

  useEffect(() => {
    function handleClickOutside(event: PointerEvent) {
      if (
        accountRef.current &&
        !accountRef.current.contains(event.target as Node)
      ) {
        setPanel(null);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPanel(null);
      }
    }

    document.addEventListener(
      "pointerdown",
      handleClickOutside
    );

    document.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleClickOutside
      );

      document.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, []);

  useEffect(() => {
    const supabase = getClient();

    const { data } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
        setLoading(false);

        if (!session) {
          setPanel(null);
          setNotifications([]);
        }
      }
    );

    return () => {
      data.subscription.unsubscribe();
    };
  }, []);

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

        if (
          !error &&
          (data?.role === "customer" ||
            data?.role === "provider")
        ) {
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

  useEffect(() => {
    setNotifications([]);
    setNotificationError("");
    setPanel(null);

    if (!userId) {
      setNotificationsLoading(false);
      return;
    }

    let active = true;
    let requestNumber = 0;

    const supabase = getClient();

    setNotificationsLoading(true);

    async function loadNotifications() {
      const currentRequest = ++requestNumber;

      try {
        const { data, error } = await supabase
          .from("notifications")
          .select(
            "id, title, message, is_read, created_at"
          )
          .eq("user_id", userId)
          .order("created_at", {
            ascending: false,
          });

        if (
          !active ||
          currentRequest !== requestNumber
        ) return;

        if (error) {
          setNotificationError(
            "تعذر تحميل الإشعارات."
          );
        } else {
          setNotifications(data ?? []);
          setNotificationError("");
        }
      } catch {
        if (
          active &&
          currentRequest === requestNumber
        ) {
          setNotificationError(
            "تعذر الاتصال بالخادم."
          );
        }
      } finally {
        if (
          active &&
          currentRequest === requestNumber
        ) {
          setNotificationsLoading(false);
        }
      }
    }

    void loadNotifications();

    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        () => void loadNotifications()
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void loadNotifications();
        }
      });

    const timer = window.setInterval(() => {
      void loadNotifications();
    }, 30000);

    return () => {
      active = false;
      window.clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  async function markAsRead(ids: string[]) {
    if (
      !userId ||
      readingRef.current ||
      ids.length === 0
    ) return;

    readingRef.current = true;
    setReading(true);
    setNotificationError("");

    try {
      const { data, error } = await getClient()
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", userId)
        .in("id", ids)
        .select("id");

      if (error || !data?.length) {
        setNotificationError(
          "تعذر تحديث حالة الإشعار."
        );
        return;
      }

      const updatedIds = new Set(
        data.map((n) => n.id)
      );

      setNotifications((current) =>
        current.map((n) =>
          updatedIds.has(n.id)
            ? { ...n, is_read: true }
            : n
        )
      );
    } catch {
      setNotificationError(
        "حدث خطأ. حاولي مرة أخرى."
      );
    } finally {
      readingRef.current = false;
      setReading(false);
    }
  }

  async function logout() {
    if (busy) return;

    setBusy(true);
    setMessage("");

    try {
      const { error } =
        await getClient().auth.signOut({
          scope: "local",
        });

      if (error) {
        setMessage(
          "تعذر إكمال تسجيل الخروج."
        );
      } else {
        setPanel(null);
        setNotifications([]);
      }
    } catch {
      setMessage(
        "حدث خطأ. حاولي مرة أخرى."
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading) return null;

  if (!user) {
    return (
      <Link
        href="/login"
        className={buttonStyle}
      >
        تسجيل الدخول
      </Link>
    );
  }

  return (
    <div
      ref={accountRef}
      className="relative flex items-center gap-2"
    >
      <button
        type="button"
        aria-expanded={panel === "account"}
        onClick={() => togglePanel("account")}
        className={buttonStyle}
      >
        حسابي
      </button>

      <button
        type="button"
        aria-label={`الإشعارات: ${unreadCount} غير مقروءة`}
        aria-expanded={panel === "notifications"}
        onClick={() =>
          togglePanel("notifications")
        }
        className={`${buttonStyle} relative`}
      >
        🔔

        {unreadCount > 0 && (
          <span className="absolute -right-2 -top-2 rounded-full bg-red-600 px-2 py-0.5 text-xs text-white">
            {unreadCount > 99
              ? "99+"
              : unreadCount}
          </span>
        )}
      </button>

      {panel === "notifications" && (
        <SharedPanel
          title="الإشعارات"
          onClose={closePanel}
        >
          {unreadCount > 0 && (
            <button
              type="button"
              disabled={reading}
              onClick={() =>
                void markAsRead(
                  notifications
                    .filter((n) => !n.is_read)
                    .map((n) => n.id)
                )
              }
              className="mb-3 w-full rounded-lg border border-[#D4AF37] px-3 py-2 text-sm font-bold text-[#0F2E22] hover:bg-[#F1E9D8] disabled:opacity-50"
            >
              {reading
                ? "جاري التحديث..."
                : "قراءة الكل"}
            </button>
          )}

          {notificationError && (
            <p
              role="alert"
              className="mb-3 text-sm text-red-600"
            >
              {notificationError}
            </p>
          )}

          <div className="max-h-80 space-y-2 overflow-y-auto">
            {notificationsLoading ? (
              <p className="text-sm text-gray-500">
                جاري تحميل الإشعارات...
              </p>
            ) : notifications.length === 0 ? (
              <p className="text-sm text-gray-600">
                لا توجد إشعارات
              </p>
            ) : (
              notifications.map((n) => (
                <button
                  type="button"
                  key={n.id}
                  disabled={reading || n.is_read}
                  onClick={() =>
                    void markAsRead([n.id])
                  }
                  className={`w-full rounded-xl border border-[#D4AF37]/50 p-3 text-right ${
                    n.is_read
                      ? "bg-white"
                      : "bg-amber-50 hover:bg-amber-100"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0F2E22]">
                      {n.title}
                    </span>

                    {!n.is_read && (
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#D4AF37]" />
                    )}
                  </div>

                  <p className="mt-2 break-words text-sm text-gray-600">
                    {n.message}
                  </p>

                  <p className="mt-2 text-xs text-gray-500">
                    {new Date(
                      n.created_at
                    ).toLocaleString("ar-SA")}
                  </p>
                </button>
              ))
            )}
          </div>
        </SharedPanel>
      )}

      {panel === "account" && (
        <SharedPanel
          title="حسابي"
          onClose={closePanel}
        >
          <p className="font-bold text-[#0F2E22]">
            مرحباً،{" "}
            {user.user_metadata?.full_name ||
              "بك في خِدمة"}
          </p>

          <p className="mt-3 rounded-lg border border-[#D4AF37] px-3 py-2 text-sm font-bold text-[#0F2E22]">
            {role === "provider"
              ? "مقدم خدمة"
              : role === "customer"
              ? "عميل"
              : "نوع الحساب غير محدد"}
          </p>

          <p
            dir="ltr"
            className="mt-3 break-all text-xs text-[#3E5248]"
          >
            {user.email}
          </p>

          <button
            type="button"
            disabled={busy}
            onClick={logout}
            className="mt-4 w-full rounded-xl border border-[#D4AF37] bg-[#0F2E22] py-2.5 text-sm font-bold text-[#E8C863] disabled:opacity-50"
          >
            {busy
              ? "جاري تسجيل الخروج..."
              : "تسجيل الخروج"}
          </button>

          {message && (
            <p
              className="mt-2 text-xs text-red-600"
              role="alert"
            >
              {message}
            </p>
          )}
        </SharedPanel>
      )}
    </div>
  );
}
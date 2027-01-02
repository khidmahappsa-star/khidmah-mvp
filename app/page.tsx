"use client";

import {
  useEffect, useState, useRef, useCallback,
  type FormEvent, type ReactNode,
} from "react";
import Link from "next/link";
import AuthControls, { getClient } from "./AuthControls";

type AccountRole = "customer" | "provider" | null;
type ServiceRow = {
  id: string; title: string; description: string | null;
  category_slug: string; price: number | string; is_available: boolean;
};
type ServiceItem = {
  id: string; title: string; desc: string; tag: string;
  price: number; available: boolean;
};
type ReviewRow = { stars: number; comment: string };
type BookingRow = {
  id: string; status: string; total_amount: number | string;
  scheduled_at: string; location: string | null; notes: string | null;
  completed_at: string | null; history_closed_at: string | null;
  history_visible_until: string | null;
  services: { title: string } | { title: string }[] | null;
  booking_reviews: ReviewRow | ReviewRow[] | null;
};
type BookingItem = {
  id: string; serviceTitle: string; price: number; date: string;
  time: string; location: string; notes: string; status: string;
  historyUntil: number | null; reviewStars?: number; reviewComment?: string;
};

const categories = [
  { slug: "events", label: "مناسبات" },
  { slug: "hospitality", label: "ضيافة" },
  { slug: "coffee", label: "قهوجي" },
  { slug: "reception", label: "استقبال" },
  { slug: "gifts", label: "هدايا" },
  { slug: "cleaning", label: "منزلي" },
];
const filterTabs = ["الكل", "مناسبات", "ضيافة", "هدايا", "منزلي"];
const statusLabels: Record<string, string> = {
  pending: "جديد", confirmed: "مؤكد", in_progress: "جارٍ التنفيذ",
  completed: "مكتمل", rejected: "مرفوض", cancelled: "ملغى",
  cancelled_by_customer: "ملغى من العميل",
  cancelled_by_provider: "ملغى من مقدم الخدمة",
  rescheduled: "مؤجل", disputed: "قيد معالجة النزاع",
};
const terminalStatuses = [
  "completed", "rejected", "cancelled",
  "cancelled_by_customer", "cancelled_by_provider",
];
const inputStyle = "w-full rounded-xl border border-[#D8CEBC] bg-white px-4 py-2.5 text-sm font-medium outline-none focus:border-[#B88B1E]";
const primary = "cursor-pointer rounded-xl bg-[#0F2E22] px-4 py-2.5 text-sm font-bold text-[#FBF8F3] transition hover:bg-[#184332] disabled:cursor-not-allowed disabled:opacity-50";
const secondary = "cursor-pointer rounded-xl border border-[#B88B1E] bg-[#FBF8F3] px-4 py-2.5 text-sm font-bold text-[#0F2E22] hover:bg-[#F1E9D8] disabled:opacity-50";

function englishDigits(value: string | number) {
  return String(value)
    .replace(/[٠-٩]/g, (digit) => "٠١٢٣٤٥٦٧٨٩".indexOf(digit).toString())
    .replace(/٫/g, ".");
}
function isTerminal(status: string) {
  return terminalStatuses.includes(status);
}
function mapService(row: ServiceRow): ServiceItem {
  return {
    id: row.id, title: row.title, desc: row.description || "",
    tag: categories.find((c) => c.slug === row.category_slug)?.label || "أخرى",
    price: Number(row.price), available: row.is_available,
  };
}

// Saudi Arabia uses UTC+03:00. Clamp the day when adding calendar months.
function addCalendarMonths(value: string, months: number): number | null {
  const offset = 3 * 60 * 60 * 1000;
  const date = new Date(new Date(value).getTime() + offset);
  if (!Number.isFinite(date.getTime())) return null;
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return date.getTime() - offset;
}
function historyExpiry(row: BookingRow): number | null {
  if (!isTerminal(row.status)) return null;
  if (row.history_visible_until) {
    const expiry = new Date(row.history_visible_until).getTime();
    if (Number.isFinite(expiry)) return expiry;
  }
  if (row.history_closed_at) {
    return addCalendarMonths(row.history_closed_at, row.status === "completed" ? 12 : 1);
  }
  if (row.status === "completed" && row.completed_at) {
    return addCalendarMonths(row.completed_at, 12);
  }
  // Preserve legacy records without a reliable closing date.
  return null;
}
function mapBooking(row: BookingRow): BookingItem {
  const service = Array.isArray(row.services) ? row.services[0] : row.services;
  const review = Array.isArray(row.booking_reviews) ? row.booking_reviews[0] : row.booking_reviews;
  const scheduled = new Date(row.scheduled_at);
  const dateValid = Number.isFinite(scheduled.getTime());
  return {
    id: row.id, serviceTitle: service?.title || "خدمة",
    price: Number(row.total_amount),
    date: dateValid ? scheduled.toLocaleDateString("ar-SA", { calendar: "gregory", timeZone: "Asia/Riyadh" }) : "—",
    time: dateValid ? scheduled.toLocaleTimeString("ar-SA", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Riyadh" }) : "—",
    location: row.location || "", notes: row.notes || "",
    status: row.status, historyUntil: historyExpiry(row),
    reviewStars: review?.stars, reviewComment: review?.comment,
  };
}
function serviceError(message: string) {
  const minimum = message.match(/Minimum service price is ([\d.]+) SAR/i);
  if (minimum) return "الحد الأدنى لسعر الخدمة هو " + minimum[1] + " ريال.";
  if (message.includes("Provider settings not found")) return "تعذر العثور على الإعدادات المالية لمقدم الخدمة.";
  return "تعذر حفظ الخدمة: " + message;
}

function Modal({ title, subtitle, children, onClose, busy = false, width = "max-w-lg" }: {
  title: string; subtitle?: string; children: ReactNode; onClose: () => void; busy?: boolean; width?: string;
}) {
  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) onClose();
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [busy, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2E22]/75 p-4 backdrop-blur-sm"
      onClick={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}
    >
      <div role="dialog" aria-modal="true" aria-label={title}
        className={"max-h-[90vh] w-full overflow-y-auto rounded-3xl border border-[#D4AF37]/50 bg-[#FBF8F3] p-6 shadow-2xl " + width}>
        <div className="flex items-start justify-between gap-3 border-b border-[#E2D8C6] pb-4">
          <div>
            {subtitle && <span className="text-sm font-bold text-[#B88B1E]">{subtitle}</span>}
            <h3 className="text-xl font-extrabold text-[#0F2E22] sm:text-2xl">{title}</h3>
          </div>
          <button type="button" aria-label="إغلاق" disabled={busy} onClick={onClose}
            className="rounded-lg border border-[#D4AF37]/50 px-3 py-1 text-xl font-bold hover:bg-[#F1E9D8] disabled:opacity-50">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function HomePage() {
  const [accountRole, setAccountRole] = useState<AccountRole>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const isProvider = accountRole === "provider";
  const userRef = useRef<string | null>(null);
  const reloadBookings = useRef<(() => Promise<void>) | null>(null);
  const servicesRequest = useRef(0);
  const ownServicesRequest = useRef(0);

  const [services, setServices] = useState<ServiceItem[]>([]);
  const [ownServices, setOwnServices] = useState<ServiceItem[]>([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [ownLoading, setOwnLoading] = useState(false);
  const [servicesError, setServicesError] = useState("");
  const [ownError, setOwnError] = useState("");
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsError, setBookingsError] = useState("");
  const [orderTab, setOrderTab] = useState<"active" | "history">("active");
 const [now, setNow] = useState(0);

useEffect(() => {
  setNow(Date.now());
}, []);
  const [activeFilter, setActiveFilter] = useState("الكل");
  const [searchQuery, setSearchQuery] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);
  const [bookingDate, setBookingDate] = useState("");
  const [time, setTime] = useState("12:50");
  const [period, setPeriod] = useState("م");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [bookingBusy, setBookingBusy] = useState(false);
  const [statusBusy, setStatusBusy] = useState<string | null>(null);

  const [reviewingOrderId, setReviewingOrderId] = useState<string | null>(null);
  const [stars, setStars] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [showProviderPanel, setShowProviderPanel] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState("events");
  const [newPrice, setNewPrice] = useState("400");
  const [newDesc, setNewDesc] = useState("");
  const [addingService, setAddingService] = useState(false);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [savingPriceId, setSavingPriceId] = useState<string | null>(null);
  const activeBookings = bookings.filter((order) => !isTerminal(order.status));
  const historyBookings = bookings.filter((order) =>
    isTerminal(order.status) && (order.historyUntil === null || order.historyUntil > now)
  );
  const visibleBookings = orderTab === "active" ? activeBookings : historyBookings;

  useEffect(() => {
    const { data } = getClient().auth.onAuthStateChange((_event, session) => {
      const next = session?.user.id ?? null;
      if (next === userRef.current) return;
      userRef.current = next;
      ownServicesRequest.current++;
      setUserId(next);
      setBookings([]);
      setOwnServices([]);
      setPriceDrafts({});
      setOrderTab("active");
      setShowProviderPanel(false);
      setSelectedService(null);
      setReviewingOrderId(null);
      setSuccessMessage("");
      setBookingsError("");
      setOwnError("");
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, 60000);
    window.addEventListener("focus", tick);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", tick);
    };
  }, []);

  useEffect(() => {
    setBookings([]);
    setBookingsError("");
    if (!userId || !accountRole) {
      reloadBookings.current = null;
      setBookingsLoading(false);
      return;
    }
    const supabase = getClient();
    const owner = accountRole === "provider" ? "provider_id" : "customer_id";
    let alive = true;
    let request = 0;
    setBookingsLoading(true);

    async function loadBookings() {
      const current = ++request;
      const valid = () => alive && userRef.current === userId && current === request;
      try {
        const { data, error } = await supabase
          .from("bookings")
          .select("id,status,total_amount,scheduled_at,location,notes,completed_at,history_closed_at,history_visible_until,services(title),booking_reviews(stars,comment)")
          .eq(owner, userId)
          .order("created_at", { ascending: false });
        if (!valid()) return;
        if (error) {
          console.error("Booking load:", error.message);
          setBookingsError("تعذر تحميل الطلبات. يرجى إعادة المحاولة.");
          return;
        }
        setBookings(((data ?? []) as unknown as BookingRow[]).map(mapBooking));
        setBookingsError("");
        setNow(Date.now());
      } catch {
        if (valid()) setBookingsError("تعذر الاتصال بالخادم.");
      } finally {
        if (valid()) setBookingsLoading(false);
      }
    }

    reloadBookings.current = loadBookings;
    void loadBookings();
    const channel = supabase
      .channel("khidmah-bookings-" + userId + "-" + accountRole)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "bookings",
        filter: owner + "=eq." + userId,
      }, () => { if (alive) void loadBookings(); })
      .subscribe((status) => { if (alive && status === "SUBSCRIBED") void loadBookings(); });
    const timer = window.setInterval(() => void loadBookings(), 30000);
    const focus = () => void loadBookings();
    const visibility = () => { if (document.visibilityState === "visible") focus(); };
    window.addEventListener("focus", focus);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      alive = false;
      if (reloadBookings.current === loadBookings) reloadBookings.current = null;
      window.clearInterval(timer);
      window.removeEventListener("focus", focus);
      document.removeEventListener("visibilitychange", visibility);
      void supabase.removeChannel(channel);
    };
  }, [userId, accountRole]);

  const loadServices = useCallback(async () => {
    const request = ++servicesRequest.current;
    setServicesLoading(true);
    setServicesError("");
    try {
      const { data, error } = await getClient().from("services")
        .select("id,title,description,category_slug,price,is_available")
        .eq("is_available", true);
      if (request !== servicesRequest.current) return;
      if (error) {
        console.error("Service load:", error.message);
        setServicesError("تعذر تحميل الخدمات.");
        return;
      }
      setServices(((data ?? []) as ServiceRow[]).map(mapService));
    } catch {
      if (request === servicesRequest.current) setServicesError("تعذر الاتصال بالخادم.");
    } finally {
      if (request === servicesRequest.current) setServicesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadServices();
    return () => { servicesRequest.current++; };
  }, [loadServices, userId]);

  const loadOwnServices = useCallback(async () => {
    if (!userId || !isProvider) return;
    const request = ++ownServicesRequest.current;
    const valid = () => userRef.current === userId && request === ownServicesRequest.current;
    setOwnLoading(true);
    setOwnError("");
    try {
      const { data, error } = await getClient().from("services")
        .select("id,title,description,category_slug,price,is_available")
        .eq("provider_id", userId);
      if (!valid()) return;
      if (error) {
        console.error("Own services:", error.message);
        setOwnError("تعذر تحميل خدماتك.");
        return;
      }
      const items = ((data ?? []) as ServiceRow[]).map(mapService);
      setOwnServices(items);
      setPriceDrafts(Object.fromEntries(items.map((item) => [item.id, String(item.price)])));
    } catch {
      if (valid()) setOwnError("تعذر الاتصال بالخادم.");
    } finally {
      if (valid()) setOwnLoading(false);
    }
  }, [userId, isProvider]);

  useEffect(() => {
    if (!userId || !isProvider) {
      ownServicesRequest.current++;
      setOwnServices([]);
      setShowProviderPanel(false);
      setOwnLoading(false);
      return;
    }
    void loadOwnServices();
    return () => { ownServicesRequest.current++; };
  }, [userId, isProvider, loadOwnServices]);

  function openProviderPanel() {
    if (!isProvider || !userId) return;
    setShowProviderPanel(true);
    void loadOwnServices();
  }
  function openBooking(service: ServiceItem) {
    if (!userId || accountRole !== "customer") {
      alert("يرجى تسجيل الدخول بحساب عميل لإتمام الحجز.");
      return;
    }
    // Tomorrow's date in Saudi time.
    const tomorrow = new Date(Date.now() + 27 * 60 * 60 * 1000).toISOString().slice(0, 10);
    setBookingDate(tomorrow);
    setSelectedService(service);
    setLocation("");
    setNotes("");
    setSuccessMessage("");
  }
  function closeBooking() {
    setSelectedService(null);
    setLocation("");
    setNotes("");
  }
  async function confirmBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedService || !userId || accountRole !== "customer" || bookingBusy) return;
    const termsAccepted = new FormData(event.currentTarget).get("termsAccepted") === "on";
    if (!termsAccepted || !location.trim()) {
      alert("يرجى إدخال الموقع والموافقة على الشروط والأحكام.");
      return;
    }
    const cleanTime = englishDigits(time);
    if (!/^\d{1,2}:\d{2}$/.test(cleanTime)) { alert("يرجى إدخال وقت صحيح."); return; }
    const [hours, minutes] = cleanTime.split(":").map(Number);
    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) {
      alert("يرجى إدخال وقت صحيح."); return;
    }
    const hour24 = hours % 12 + (period === "م" ? 12 : 0);
    const scheduledAt = bookingDate + "T" + String(hour24).padStart(2, "0") + ":" + String(minutes).padStart(2, "0") + ":00+03:00";
    const scheduled = new Date(scheduledAt).getTime();
    if (!Number.isFinite(scheduled) || scheduled <= Date.now()) {
      alert("يرجى اختيار موعد مستقبلي."); return;
    }
    setBookingBusy(true);
    try {
      const { data, error } = await getClient().rpc("create_booking", {
        p_service_id: selectedService.id,
        p_scheduled_at: scheduledAt,
        p_terms_version: "v1.0",
        p_terms_accepted: true,
        p_location: location.trim(),
        p_notes: notes.trim(),
      });
      if (userRef.current !== userId) return;
      if (error || !data) { alert("تعذر إنشاء الحجز: " + (error?.message || "لم يتم إنشاء الطلب.")); return; }
      closeBooking();
      setOrderTab("active");
      setSuccessMessage("تم إرسال طلب الحجز بنجاح.");
      await reloadBookings.current?.();
    } catch {
      alert("تعذر الاتصال بالخادم.");
    } finally {
      setBookingBusy(false);
    }
  }

  async function advanceStatus(id: string) {
    if (!userId || !isProvider || statusBusy) return;
    const order = bookings.find((item) => item.id === id);
    if (!order || !["pending", "confirmed", "in_progress"].includes(order.status)) return;
    setStatusBusy(id);
    try {
      const { data, error } = await getClient().rpc("advance_booking_status", {
        p_booking_id: id, p_expected_status: order.status,
      });
      if (userRef.current !== userId) return;
      if (error || data === false) {
        alert("تعذر تحديث حالة الطلب. " + (error?.message || ""));
        await reloadBookings.current?.();
        return;
      }
      await reloadBookings.current?.();
      setSuccessMessage("تم تحديث حالة الطلب.");
    } catch {
      alert("تعذر تحديث حالة الطلب.");
    } finally {
      setStatusBusy(null);
    }
  }

  function openReview(order: BookingItem) {
    if (accountRole !== "customer" || order.status !== "completed") return;
    if (order.historyUntil !== null && order.historyUntil <= Date.now()) return;
    setReviewingOrderId(order.id);
    setStars(order.reviewStars || 5);
    setReviewComment(order.reviewComment || "");
  }
  async function saveReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reviewingOrderId || !userId || accountRole !== "customer" || reviewBusy) return;
    const id = reviewingOrderId;
    setReviewBusy(true);
    try {
      const { error } = await getClient().rpc("khidmah_save_booking_review", {
        p_booking_id: id, p_stars: stars, p_comment: reviewComment.trim(),
      });
      if (userRef.current !== userId) return;
      if (error) { console.error("Review:", error.message); alert("تعذر حفظ التقييم."); return; }
      setBookings((items) => items.map((item) => item.id === id
        ? { ...item, reviewStars: stars, reviewComment: reviewComment.trim() } : item));
      setReviewingOrderId(null);
      setReviewComment("");
      setSuccessMessage("تم حفظ التقييم بنجاح.");
      await reloadBookings.current?.();
    } catch {
      alert("تعذر الاتصال بالخادم.");
    } finally {
      setReviewBusy(false);
    }
  }

  async function saveServicePrice(service: ServiceItem) {
    if (!userId || !isProvider || savingPriceId || !ownServices.some((item) => item.id === service.id)) return;
    const raw = englishDigits(priceDrafts[service.id] ?? service.price).trim();
    const price = Number(raw);
    if (!raw || !Number.isFinite(price) || price <= 0) {
      alert("يرجى إدخال سعر صحيح."); return;
    }
    setSavingPriceId(service.id);
    try {
      const { data, error } = await getClient().rpc("khidmah_update_service_price", {
        p_service_id: service.id, p_price: price,
      });
      if (userRef.current !== userId) return;
      if (error) { alert(serviceError(error.message)); return; }
      const saved = Number(data);
      if (data === null || !Number.isFinite(saved)) { alert("تعذر تأكيد السعر الجديد."); return; }
      setOwnServices((items) => items.map((item) => item.id === service.id ? { ...item, price: saved } : item));
      setServices((items) => items.map((item) => item.id === service.id ? { ...item, price: saved } : item));
      setPriceDrafts((drafts) => ({ ...drafts, [service.id]: String(saved) }));
      alert("تم حفظ السعر بنجاح.");
    } catch {
      alert("تعذر حفظ السعر.");
    } finally {
      setSavingPriceId(null);
    }
  }

  async function addService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId || !isProvider || addingService) return;
    const price = Number(englishDigits(newPrice));
    if (!newTitle.trim() || !Number.isFinite(price) || price <= 0) {
      alert("يرجى إدخال اسم الخدمة وسعر صحيح."); return;
    }
    setAddingService(true);
    try {
      const { error } = await getClient().from("services").insert({
        provider_id: userId, category_slug: newCategory,
        title: newTitle.trim(), description: newDesc.trim(),
        price, is_available: true,
      });
      if (userRef.current !== userId) return;
      if (error) { alert(serviceError(error.message)); return; }
      setNewTitle("");
      setNewDesc("");
      setNewPrice("400");
      setSuccessMessage("تمت إضافة الخدمة بنجاح.");
      await Promise.all([loadServices(), loadOwnServices()]);
    } catch {
      alert("تعذر إضافة الخدمة.");
    } finally {
      setAddingService(false);
    }
  }

  const filteredServices = services.filter((item) => {
    const same = activeFilter === "الكل" || item.tag === activeFilter
      || (activeFilter === "ضيافة" && item.tag === "قهوجي")
      || (activeFilter === "مناسبات" && item.tag === "استقبال");
    const query = searchQuery.trim().toLowerCase();
    return same && (!query || item.title.toLowerCase().includes(query)
      || item.desc.toLowerCase().includes(query) || item.tag.includes(query));
  });

  return (
    <div dir="rtl" className="min-h-screen bg-[#F7F3EB] text-[#0F2E22]">
      <header className="sticky top-0 z-30 border-b border-[#D8CEBC] bg-[#FBF8F3]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F2E22] text-lg font-bold text-[#D4AF37] shadow-sm">خ</div>
            <div>
              <span className="block text-xl font-extrabold tracking-tight">خِدمة</span>
              <span className="block text-xs font-semibold text-[#3E5248]">منصة خدمات المناسبات والمنازل</span>
            </div>
          </div>
          <nav className="order-last flex w-full flex-wrap items-center justify-center gap-5 text-sm font-bold md:order-none md:w-auto">
            <Link href="#services" className="hover:text-[#B88B1E]">الخدمات</Link>
            <Link href="#orders" onClick={() => setOrderTab("active")} className="hover:text-[#B88B1E]">
              {isProvider ? "طلبات خدماتي" : "طلباتي"} (<span dir="ltr">{activeBookings.length}</span>)
            </Link>
            <Link href="#how-it-works" className="hover:text-[#B88B1E]">كيف تعمل المنصة</Link>
          </nav>
          <div className="flex flex-wrap items-center gap-2.5">
            <AuthControls role={accountRole} onRoleChange={setAccountRole} />
            {isProvider && <button type="button" onClick={openProviderPanel} className={secondary}>لوحة مقدم الخدمة</button>}
            <Link href="#services" className={primary}>استكشف الخدمات</Link>
          </div>
        </div>
      </header>

      {successMessage && (
        <div className="mx-auto mt-4 max-w-6xl px-4 sm:px-6">
          <div role="status" className="flex items-center justify-between rounded-2xl border border-[#D4AF37]/60 bg-[#0F2E22] px-5 py-3 text-sm font-bold text-[#FBF8F3] shadow">
            <span>✅ {successMessage}</span>
            <button type="button" aria-label="إغلاق الرسالة" onClick={() => setSuccessMessage("")}>×</button>
          </div>
        </div>
      )}

      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex rounded-full border border-[#D4AF37]/40 bg-[#0F2E22] px-4 py-1.5 text-xs font-bold text-[#E8C863]">نموذج أولي تفاعلي • منصة سعودية</div>
            <h1 className="text-4xl font-black leading-tight sm:text-5xl">
              خِدمة — <span className="text-[#B88B1E]">فخامة مناسباتك</span>{" "}وراحة منزلك في مكان واحد
            </h1>
            <p className="max-w-2xl text-base font-medium leading-relaxed text-[#264236] sm:text-lg">
              منصة سعودية تربط العملاء بمقدمي خدمات المناسبات والخدمات المنزلية؛ تصفح الخدمات والأسعار، احجز بسهولة، وتابع طلبك خطوة بخطوة.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link href="#services" className="rounded-2xl bg-[#0F2E22] px-7 py-3.5 text-base font-bold text-[#FBF8F3] shadow-md hover:bg-[#184332]">استكشف الخدمات</Link>
              {isProvider && <button type="button" onClick={openProviderPanel} className={secondary}>إدارة خدماتي وأسعاري</button>}
            </div>
            <div className="grid grid-cols-3 gap-4 border-t border-[#DFD5C3] pt-6 text-center sm:text-right">
              <div><div className="text-2xl font-extrabold">{services.length}</div><div className="text-sm font-semibold text-[#3E5248]">خدمات متاحة</div></div>
              <div><div className="text-2xl font-extrabold text-[#B88B1E]">★</div><div className="text-sm font-semibold text-[#3E5248]">تقييم التجربة</div></div>
              <div><div className="text-2xl font-extrabold">فوري</div><div className="text-sm font-semibold text-[#3E5248]">متابعة الطلبات</div></div>
            </div>
          </div>
          <div className="lg:col-span-5">
            <div className="rounded-3xl border-2 border-[#D4AF37] bg-[#0F2E22] p-6 text-[#FBF8F3] shadow-xl">
              <div className="flex items-center justify-between gap-3 border-b border-[#D4AF37]/50 pb-5">
                <div><span className="text-sm font-semibold text-[#E8C863]">تجربة حجز سهلة</span><h2 className="mt-2 text-2xl font-bold text-white">خدماتك أقرب إليك</h2></div>
                <span className="shrink-0 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-2 text-xs font-bold text-[#E8C863]">متاح اليوم</span>
              </div>
              <div className="mt-5 space-y-3">
                {["القهوة والضيافة", "المناسبات والاستقبال", "الهدايا والورود والتوزيعات", "التنظيف والعناية المنزلية"].map((service) => (
                  <div key={service} className="flex items-center justify-between gap-3 rounded-2xl border border-[#D4AF37]/40 bg-white/5 px-4 py-4">
                    <span className="font-bold text-white">{service}</span><span className="text-[#D4AF37]">✓</span>
                  </div>
                ))}
              </div>
              <div className="mt-6 border-t border-[#D4AF37]/50 pt-5">
                <p className="mb-4 text-center text-lg font-bold text-[#E8C863]">خيارات تناسب ميزانيتك</p>
                <Link href="#services" className="block w-full rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-5 py-3 text-center font-bold text-[#0F2E22] hover:bg-[#E8C863]">استكشف الخدمات</Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="services" className="scroll-mt-40 border-t border-[#E2D8C6] bg-[#FBF8F3] py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div><span className="text-sm font-bold tracking-wide text-[#B88B1E]">الخدمات الأساسية</span><h2 className="mt-1 text-3xl font-extrabold">اختر الخدمة التي تناسب مناسبتك أو منزلك</h2></div>
            <p className="max-w-md text-sm font-semibold text-[#264236]">صفّ الخدمات حسب التصنيف أو ابحث بالاسم.</p>
          </div>
          <div className="mb-8 flex flex-col gap-4 rounded-2xl border border-[#E2D8C6] bg-[#F7F3EB] p-4 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {filterTabs.map((tab) => (
                <button type="button" key={tab} aria-pressed={activeFilter === tab}
                  onClick={() => setActiveFilter(tab)} className={"rounded-xl px-4 py-2 text-sm font-bold transition " + (activeFilter === tab ? "bg-[#0F2E22] text-[#E8C863] shadow-sm" : "bg-white hover:bg-[#EFE8D8]")}>{tab}</button>
              ))}
            </div>
            <div className="w-full md:w-72">
              <input type="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="ابحث عن خدمة (مثال: قهوجي، مناسبات)..." className={inputStyle} />
            </div>
          </div>
          {servicesError && <p role="alert" className="mb-4 text-red-700">{servicesError} <button type="button" className="underline" onClick={() => void loadServices()}>إعادة المحاولة</button></p>}
          {servicesLoading ? <p>جاري تحميل الخدمات...</p> : filteredServices.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBBFA9] bg-[#F7F3EB] p-10 text-center font-semibold text-[#3E5248]">لا توجد خدمات مطابقة لبحثك الحالي.</div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredServices.map((item) => (
                <div key={item.id} className="group flex flex-col justify-between rounded-2xl border border-[#DFD5C3] bg-[#F7F3EB] p-6 transition hover:-translate-y-0.5 hover:border-[#B88B1E] hover:shadow-md">
                  <div>
                    <span className="inline-block rounded-lg bg-[#0F2E22] px-3 py-1 text-xs font-bold text-[#E8C863]">{item.tag}</span>
                    <h3 className="mt-4 text-xl font-extrabold group-hover:text-[#B88B1E]">{item.title}</h3>
                    <p className="mt-2 text-sm font-medium leading-relaxed text-[#264236]">{item.desc}</p>
                  </div>
                  <div className="mt-6 flex items-center justify-between gap-2 border-t border-[#E5DCCB] pt-4">
                    <span className="font-extrabold"><span dir="ltr">{item.price}</span> ر.س</span>
                    <button type="button" onClick={() => openBooking(item)} className={primary}>احجز الآن</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section id="orders" className="scroll-mt-40 border-t border-[#E2D8C6] py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-6"><span className="text-sm font-bold text-[#B88B1E]">متابعة الحجوزات والتقييمات</span><h2 className="mt-1 text-3xl font-extrabold">{isProvider ? "طلبات خدماتي" : "طلباتي"}</h2></div>
          <div className="mb-6 flex flex-wrap gap-3">
            <button type="button" aria-pressed={orderTab === "active"} onClick={() => setOrderTab("active")} className={orderTab === "active" ? primary : secondary}>الطلبات النشطة ({activeBookings.length})</button>
            <button type="button" aria-pressed={orderTab === "history"} onClick={() => setOrderTab("history")} className={orderTab === "history" ? primary : secondary}>سجل الطلبات ({historyBookings.length})</button>
          </div>
          {bookingsError && <p role="alert" className="mb-4 text-red-700">{bookingsError} <button type="button" className="underline" onClick={() => void reloadBookings.current?.()}>إعادة المحاولة</button></p>}
          {!userId ? (
            <div className="rounded-3xl border border-[#DFD5C3] bg-[#FBF8F3] p-10 text-center"><p className="mb-5">سجل الدخول لمتابعة طلباتك.</p><Link href="/login" className={primary}>تسجيل الدخول</Link></div>
          ) : bookingsLoading || !accountRole ? <p>جاري تحميل الطلبات...</p> : visibleBookings.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#CBBFA9] bg-[#FBF8F3] p-10 text-center">{orderTab === "active" ? "لا توجد طلبات نشطة حاليًا." : "لا توجد طلبات في السجل."}</div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {visibleBookings.map((order) => (
                <div key={order.id} className="min-w-0 rounded-2xl border border-[#CFC4AE] bg-[#FBF8F3] p-5 shadow-sm sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="break-all text-xs font-bold text-[#3E5248]">رقم الطلب: <span dir="ltr">{order.id}</span></p>
                      <h3 className="mt-1 text-xl font-black">{order.serviceTitle}</h3>
                    </div>
                    <span className={"rounded-full px-3 py-1.5 text-xs font-bold " + (order.status === "completed" ? "bg-green-100 text-green-800" : isTerminal(order.status) ? "bg-red-100 text-red-700" : "bg-[#0F2E22] text-[#E8C863]")}>{statusLabels[order.status] || "حالة أخرى"}</span>
                  </div>
                  <div className="mt-5 grid gap-3 text-sm font-semibold sm:grid-cols-2">
                    <div className="rounded-xl bg-[#F7F3EB] px-3.5 py-2.5">📅 التاريخ: {order.date}</div>
                    <div className="rounded-xl bg-[#F7F3EB] px-3.5 py-2.5">⏰ الوقت: {order.time}</div>
                    <div className="break-words rounded-xl bg-[#F7F3EB] px-3.5 py-2.5">📍 الموقع: {order.location}</div>
                    <div className="rounded-xl bg-[#F7F3EB] px-3.5 py-2.5">💰 المبلغ: <span className="font-extrabold text-[#B88B1E]">{order.price} ر.س</span></div>
                  </div>
                  {order.notes && <p className="mt-3 break-words rounded-xl bg-[#F7F3EB] p-3 text-sm"><strong>ملاحظات:</strong> {order.notes}</p>}
                  {orderTab === "history" && order.historyUntil !== null && (
                    <p className="mt-3 text-xs text-gray-500">يبقى في سجل الطلبات حتى {new Date(order.historyUntil).toLocaleDateString("ar-SA", { calendar: "gregory", timeZone: "Asia/Riyadh" })}</p>
                  )}
                  {order.reviewStars && (
                    <div className="mt-4 rounded-xl border border-[#D4AF37]/50 bg-[#F7F3EB] p-4">
                      <div dir="ltr" className="text-right text-lg font-extrabold text-[#B88B1E]">{"★".repeat(order.reviewStars)}{"☆".repeat(5 - order.reviewStars)} ({order.reviewStars}/5)</div>
                      {order.reviewComment && <p className="mt-2 break-words text-sm">{order.reviewComment}</p>}
                    </div>
                  )}
                  {((accountRole === "customer" && order.status === "completed") || (isProvider && ["pending", "confirmed", "in_progress"].includes(order.status))) && (
                    <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-[#E5DCCB] pt-4">
                      {accountRole === "customer" && order.status === "completed" && <button type="button" onClick={() => openReview(order)} className={primary}>{order.reviewStars ? "تعديل التقييم" : "قيّم الخدمة ★"}</button>}
                      {isProvider && ["pending", "confirmed", "in_progress"].includes(order.status) && (
                        <button type="button" disabled={statusBusy !== null} onClick={() => void advanceStatus(order.id)} className={primary}>
                          {statusBusy === order.id ? "جاري التحديث..." : order.status === "pending" ? "قبول الحجز" : order.status === "confirmed" ? "بدء تنفيذ الخدمة" : "إنهاء الخدمة"}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-40 pb-16">
        <div className={"mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 " + (isProvider ? "lg:grid-cols-2" : "")}>
          <div className="rounded-3xl border border-[#DFD5C3] bg-[#FBF8F3] p-8">
            <h2 className="text-2xl font-extrabold">كيف تعمل «خِدمة»؟</h2>
            <ul className="mt-5 space-y-4 text-base font-medium leading-relaxed text-[#264236]">
              <li><strong>1. اختر الخدمة:</strong> تصفح خدمات المناسبات والمنازل وقارن الأسعار.</li>
              <li><strong>2. حدد الموعد والموقع:</strong> اختر التاريخ والوقت والموقع وأضف ملاحظاتك.</li>
              <li><strong>3. تابع حالة الطلب:</strong> من جديد ومؤكد وجارٍ التنفيذ حتى مكتمل، ثم قيّم التجربة.</li>
            </ul>
          </div>
          {isProvider && (
            <div className="rounded-3xl bg-[#0F2E22] p-8 text-[#FBF8F3]">
              <span className="text-sm font-bold text-[#E8C863]">لمقدمي الخدمات</span>
              <h2 className="mt-1 text-2xl font-extrabold">تحكم بأسعارك وخدماتك وحجوزاتك</h2>
              <p className="mt-3 text-base leading-relaxed text-[#DFD7C5]">أضف خدماتك الخاصة وعدّل أسعارها وتابع طلبات العملاء.</p>
              <button type="button" onClick={openProviderPanel} className="mt-6 rounded-xl bg-[#D4AF37] px-6 py-3 text-sm font-bold text-[#0F2E22] hover:bg-[#E3C152]">فتح لوحة مقدم الخدمة</button>
            </div>
          )}
        </div>
      </section>

      {selectedService && (
        <Modal title={selectedService.title} subtitle="إتمام طلب الحجز" onClose={closeBooking} busy={bookingBusy}>
          <form onSubmit={confirmBooking} className="mt-5 space-y-4">
            <label className="block text-sm font-extrabold">التاريخ
              <input type="date" required value={bookingDate} onChange={(event) => setBookingDate(event.target.value)} className={inputStyle + " mt-2"} />
            </label>
            <div>
              <label htmlFor="booking-time" className="mb-2 block text-sm font-extrabold">الوقت</label>
              <div dir="ltr" className="flex gap-2">
                <input id="booking-time" type="text" inputMode="numeric" maxLength={5} required value={time} placeholder="12:50" onChange={(event) => setTime(englishDigits(event.target.value).replace(/[^0-9:]/g, ""))} className={inputStyle} />
                <select aria-label="الفترة" value={period} onChange={(event) => setPeriod(event.target.value)} className="rounded-xl border border-[#D8CEBC] bg-white px-4"><option value="ص">ص</option><option value="م">م</option></select>
              </div>
            </div>
            <label className="block text-sm font-extrabold">المدينة / الحي
              <input type="text" required value={location} onChange={(event) => setLocation(event.target.value)} placeholder="مثال: تبوك - الحي" className={inputStyle + " mt-2"} />
            </label>
            <label className="block text-sm font-extrabold">ملاحظات إضافية (اختياري)
              <textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="عدد الضيوف أو أي طلبات خاصة..." className={inputStyle + " mt-2"} />
            </label>
            <div className="flex justify-between rounded-2xl bg-[#F7F3EB] p-4 font-bold"><span>سعر الخدمة</span><span>{selectedService.price} ر.س</span></div>
            <label className="flex items-start gap-2 rounded-xl border border-[#D8CEBC] p-3 text-sm"><input type="checkbox" name="termsAccepted" required className="mt-1 accent-[#0F2E22]" /><span>أوافق على الشروط والأحكام وسياسة العربون والإلغاء والاسترداد.</span></label>
            <div className="flex gap-3 pt-2">
              <button type="submit" disabled={bookingBusy} className={primary + " flex-1"}>{bookingBusy ? "جاري إرسال الطلب..." : "تأكيد الحجز"}</button>
              <button type="button" disabled={bookingBusy} onClick={closeBooking} className={secondary}>إلغاء</button>
            </div>
          </form>
        </Modal>
      )}

      {reviewingOrderId && (
        <Modal title="كيف كانت تجربتك مع «خِدمة»؟" subtitle="تقييم التجربة" onClose={() => setReviewingOrderId(null)} busy={reviewBusy} width="max-w-md">
          <form onSubmit={saveReview} className="mt-5 space-y-4">
            <p className="text-sm font-extrabold">اختر التقييم (من 1 إلى 5 نجوم):</p>
            <div dir="ltr" className="flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((number) => (
                <button key={number} type="button" aria-label={number + " من 5"} aria-pressed={stars === number} disabled={reviewBusy} onClick={() => setStars(number)}
                  className={"rounded-xl px-3 py-2 text-xl font-bold " + (number <= stars ? "bg-[#0F2E22] text-[#E8C863]" : "border border-[#D8CEBC] bg-white text-gray-400")}>★</button>
              ))}
            </div>
            <label className="block text-sm font-extrabold">تعليقك (اختياري)
              <textarea rows={4} maxLength={1000} value={reviewComment} onChange={(event) => setReviewComment(event.target.value)} className={inputStyle + " mt-2"} placeholder="شاركنا ملاحظاتك عن الخدمة..." />
            </label>
            <div className="flex gap-3">
              <button type="submit" disabled={reviewBusy} className={primary + " flex-1"}>{reviewBusy ? "جاري الحفظ..." : "حفظ التقييم"}</button>
              <button type="button" disabled={reviewBusy} onClick={() => setReviewingOrderId(null)} className={secondary}>إلغاء</button>
            </div>
          </form>
        </Modal>
      )}

      {isProvider && showProviderPanel && (
        <Modal title="خدماتي وأسعاري" subtitle="لوحة مقدم الخدمة" width="max-w-2xl" onClose={() => setShowProviderPanel(false)} busy={addingService || savingPriceId !== null}>
          <div className="mt-5 space-y-3">
            <h4 className="text-sm font-extrabold">خدماتك الحالية</h4>
            {ownError && <p role="alert" className="text-sm text-red-700">{ownError} <button type="button" onClick={() => void loadOwnServices()} className="underline">إعادة المحاولة</button></p>}
            {ownLoading ? <p>جاري تحميل خدماتك...</p> : ownServices.length === 0 ? <p className="rounded-xl bg-[#F7F3EB] p-4">لم تضف أي خدمة حتى الآن.</p> : ownServices.map((service) => (
              <div key={service.id} className="rounded-2xl border border-[#DFD5C3] bg-white p-4">
                <div className="flex items-center justify-between gap-3">
                  <div><h4 className="font-extrabold">{service.title}</h4><p className="mt-1 text-xs text-[#3E5248]">{service.tag} — {service.available ? "متاحة" : "غير متاحة"}</p></div>
                  <span className="shrink-0 text-sm font-bold text-[#B88B1E]">{service.price} ر.س</span>
                </div>
                <div className="mt-3 flex gap-2">
                  <input type="text" inputMode="decimal" dir="ltr" aria-label={"سعر " + service.title} value={priceDrafts[service.id] ?? String(service.price)} onChange={(event) => setPriceDrafts((items) => ({ ...items, [service.id]: englishDigits(event.target.value) }))} className={inputStyle + " min-w-0"} />
                  <button type="button" disabled={savingPriceId !== null} onClick={() => void saveServicePrice(service)} className={primary + " shrink-0"}>{savingPriceId === service.id ? "جاري الحفظ..." : "حفظ السعر"}</button>
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={addService} className="mt-6 space-y-3 rounded-2xl border border-dashed border-[#CBBFA9] bg-[#F7F3EB] p-4">
            <h4 className="text-sm font-extrabold">إضافة خدمة جديدة</h4>
            <div className="grid gap-3 sm:grid-cols-3">
              <input type="text" required aria-label="اسم الخدمة" placeholder="اسم الخدمة" value={newTitle} onChange={(event) => setNewTitle(event.target.value)} className={inputStyle} />
              <select aria-label="التصنيف" value={newCategory} onChange={(event) => setNewCategory(event.target.value)} className={inputStyle}>
                {categories.map((category) => <option key={category.slug} value={category.slug}>{category.label}</option>)}
              </select>
              <input type="text" inputMode="decimal" required aria-label="السعر" placeholder="السعر" value={newPrice} onChange={(event) => setNewPrice(englishDigits(event.target.value))} className={inputStyle} />
            </div>
            <textarea rows={3} aria-label="وصف الخدمة" placeholder="وصف مختصر للخدمة..." value={newDesc} onChange={(event) => setNewDesc(event.target.value)} className={inputStyle} />
            <button type="submit" disabled={addingService} className={primary}>{addingService ? "جاري إضافة الخدمة..." : "إضافة الخدمة الآن"}</button>
          </form>
          <div className="mt-5 flex justify-end"><button type="button" disabled={addingService || savingPriceId !== null} onClick={() => setShowProviderPanel(false)} className={secondary}>إغلاق</button></div>
        </Modal>
      )}
    </div>
  );
}
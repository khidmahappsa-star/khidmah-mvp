"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AuthControls, { getClient } from "./AuthControls";

type ServiceItem = {
  id: string;
  title: string;
  desc: string;
  tag: string;
  price: number;
  rating: string;
};

type BookingItem = {
  id: string;
  serviceTitle: string;
  price: number;
  date: string;
  time: string;
  location: string;
  notes: string;
  status: "جديد" | "مؤكد" | "جارٍ التنفيذ" | "مكتمل";
  reviewStars?: number;
  reviewComment?: string;
};

const STORAGE_SERVICES_KEY = "khidmah_services_v1";
const STORAGE_BOOKINGS_KEY = "khidmah_bookings_v1";

const initialServices: ServiceItem[] = [
  {
    id: "events",
    title: "تنسيق المناسبات",
    desc: "تجهيز وتنظيم متكامل للحفلات واللقاءات العائلية والولائم بلمسة راقية.",
    tag: "مناسبات",
    price: 950,
    rating: "4.9",
  },
  {
    id: "hospitality",
    title: "الضيافة الفاخرة",
    desc: "تقديم راقٍ ومرتب يليق بمناسباتك وضيوفك مع طاقم محترف ومتقن.",
    tag: "ضيافة",
    price: 550,
    rating: "4.9",
  },
  {
    id: "qahwaji",
    title: "قهوجي وصبّابين",
    desc: "قهوة سعودية أصيلة وتقديم تقليدي بلمسة احترافية وأواني فخمة.",
    tag: "ضيافة",
    price: 350,
    rating: "5.0",
  },
  {
    id: "reception",
    title: "طاقم الاستقبال",
    desc: "فريق استقبال منظم ومرحب يضمن انسيابية دخول ضيوفك بأعلى مستوى.",
    tag: "مناسبات",
    price: 450,
    rating: "4.8",
  },
  {
    id: "gifts",
    title: "هدايا وورود وتوزيعات",
    desc: "تنسيقات وتوزيعات مختارة بعناية للمناسبات واللحظات السعيدة.",
    tag: "هدايا",
    price: 280,
    rating: "4.9",
  },
  {
    id: "cleaning",
    title: "العناية والتنظيف المنزلي",
    desc: "عناية منزلية متكاملة بمعايير عالية ونظافة دقيقة قبل وبعد المناسبات.",
    tag: "منزلي",
    price: 220,
    rating: "4.8",
  },
];

const filterTabs = ["الكل", "مناسبات", "ضيافة", "هدايا", "منزلي"];

const statusOrder: BookingItem["status"][] = [
  "جديد",
  "مؤكد",
  "جارٍ التنفيذ",
  "مكتمل",
];

function toEnglishDigits(str: string | number): string {
  return String(str).replace(/[٠-٩]/g, (d) =>
    "٠١٢٣٤٥٦٧٨٩".indexOf(d).toString()
  );
}

export default function HomePage() {
  const [accountRole, setAccountRole] = useState<"customer" | "provider" | null>(null);
  const isProvider = accountRole === "provider";
  const [services, setServices] = useState<ServiceItem[]>(initialServices);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const [activeFilter, setActiveFilter] = useState("الكل");
  const [searchQuery, setSearchQuery] = useState("");

  const [selectedService, setSelectedService] = useState<ServiceItem | null>(
    null
  );
  const [day, setDay] = useState("24");
  const [month, setMonth] = useState("12");
  const [year, setYear] = useState("2026");
  const [time, setTime] = useState("12:50");
  const [period, setPeriod] = useState("م");
  const [customPrice, setCustomPrice] = useState("350");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [reviewingOrderId, setReviewingOrderId] = useState<string | null>(null);
  const [stars, setStars] = useState(5);
  const [reviewComment, setReviewComment] = useState("");

  const [showProviderPanel, setShowProviderPanel] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newTag, setNewTag] = useState("مناسبات");
  const [newPrice, setNewPrice] = useState("400");
  const [newDesc, setNewDesc] = useState("");

useEffect(() => {
  const supabase = getClient();
  let active = true;
  let requestId = 0;

  async function loadBookings() {
    const current = ++requestId;
    const { data, error } = await supabase
      .from("bookings")
      .select("*, services(title)")
      .order("created_at", { ascending: false });

    if (!active || current !== requestId) return;

    if (error) {
      console.error(error.message);
      setBookings([]);
      return;
    }

    const statuses: Record<string, BookingItem["status"]> = {
      pending: "جديد",
      confirmed: "مؤكد",
     in_progress: "جارٍ التنفيذ",
      completed: "مكتمل",
    };

    setBookings((data || []).map((item) => ({
      id: item.id,
      serviceTitle: item.services?.title || "خدمة",
      price: Number(item.total_amount),
      date: new Date(item.scheduled_at).toLocaleDateString("ar-SA", {
        calendar: "gregory",
        timeZone: "Asia/Riyadh",
      }),
      time: new Date(item.scheduled_at).toLocaleTimeString("ar-SA", {
        hour: "numeric",
        minute: "2-digit",
        timeZone: "Asia/Riyadh",
      }),
      location: item.location || "",
      notes: item.notes || "",
      status: statuses[item.status] || item.status,
    })));

    setHydrated(true);
  }
const bookingsChannel = supabase
  .channel("bookings-realtime")
  .on(
    "postgres_changes",
    {
      event: "*",
      schema: "public",
      table: "bookings",
    },
    () => {
      if (active) void loadBookings();
    }
  )
  .subscribe();
  const { data: { subscription } } =
    supabase.auth.onAuthStateChange((_event, session) => {
      requestId++;
      setBookings([]);
      if (session) {
        setTimeout(() => {
          if (active) void loadBookings();
        }, 0);
      }
    });

  return () => {
    active = false;
    subscription.unsubscribe();
    void supabase.removeChannel(bookingsChannel);
  };
}, []);

  useEffect(() => {
    async function loadServices() {
      const supabase = getClient();

      const { data, error } = await supabase
        .from("services")
        .select("*")
        .eq("is_available", true);

      if (error) {
        console.error(error.message);
        return;
      }

      const categories: Record<string, string> = {
        cleaning: "منزلي",
        hospitality: "ضيافة",
        coffee: "قهوجي",
        reception: "استقبال",
        events: "مناسبات",
        gifts: "هدايا"
      };

      setServices((data || []).map((item) => ({
        id: item.id,
        title: item.title,
        desc: item.description || "",
        tag: categories[item.category_slug] || "أخرى",
        price: Number(item.price),
        rating: "جديد"
      })));
    }

    loadServices();
  }, []);

  function openBooking(service: ServiceItem) {
    setSelectedService(service);
    setCustomPrice(String(service.price));
    setSuccessMessage("");
  }

  function closeBooking() {
    setSelectedService(null);
    setLocation("");
    setNotes("");
  }

  async function handleConfirmBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedService) return;
const formData = new FormData(e.currentTarget as HTMLFormElement);
const termsAccepted = formData.get("termsAccepted") === "on";

if (!termsAccepted) {
  alert("يجب الموافقة على الشروط والأحكام قبل تأكيد الحجز.");
  return;
}
    const finalPrice = Number(toEnglishDigits(customPrice)) || 0;
    const formattedDate = `${toEnglishDigits(year)}-${toEnglishDigits(
      month
    ).padStart(2, "0")}-${toEnglishDigits(day).padStart(2, "0")}`;
    const formattedTime = `${toEnglishDigits(time)} ${period}`;
const [hours, minutes] = toEnglishDigits(time).split(":").map(Number);

const hour24 = (hours % 12) + (period === "م" ? 12 : 0);

const scheduledAt = `${formattedDate}T${String(hour24).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:00+03:00`;
   const supabase = getClient();

const { data: bookingId, error } = await supabase.rpc("create_booking", {
  p_service_id: selectedService.id,
  p_scheduled_at: scheduledAt,
  p_terms_version: "v1.0",
  p_terms_accepted: termsAccepted,
  p_location: location.trim(),
  p_notes: notes,
});

if (error || !bookingId) {
  alert("تعذر إنشاء الحجز: " + (error?.message || "لم يتم إنشاء الطلب"));
  return;
}

const newBooking: BookingItem = {
  id: bookingId,
  serviceTitle: selectedService.title,
  price: selectedService.price,
  date: formattedDate,
  time: formattedTime,
  location: location.trim(),
  notes,
  status: "جديد",
};

setBookings((prev) => [newBooking, ...prev]);

setSuccessMessage("تم إرسال طلب الحجز بنجاح");

closeBooking();
  }

async function advanceStatus(id: string) {
  const booking = bookings.find((item) => item.id === id);
  if (!booking) return;

  const statusMap: Record<string, string> = {
    "جديد": "pending",
    "مؤكد": "confirmed",
    "جار التنفيذ": "in_progress",
  };

  const currentStatus = statusMap[booking.status];
  if (!currentStatus) return;

  const supabase = getClient();

  const { data, error } = await supabase.rpc(
    "advance_booking_status",
    {
      p_booking_id: id,
      p_expected_status: currentStatus,
    }
  );

  if (error) {
    alert("تعذر تحديث حالة الطلب: " + error.message);
    return;
  }

  const nextIndex = statusOrder.indexOf(booking.status) + 1;
  const nextStatus = statusOrder[nextIndex];

  if (!data || !nextStatus) return;

  setBookings((prev) =>
    prev.map((item) =>
      item.id === id
        ? { ...item, status: nextStatus }
        : item
    )
  );
}

  function openReviewModal(
    orderId: string,
    existingStars?: number,
    existingComment?: string
  ) {
    setReviewingOrderId(orderId);
    setStars(existingStars || 5);
    setReviewComment(existingComment || "");
  }

  function handleSaveReview(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewingOrderId) return;

    setBookings((prev) =>
      prev.map((order) =>
        order.id === reviewingOrderId
          ? {
              ...order,
              reviewStars: stars,
              reviewComment: reviewComment.trim(),
            }
          : order
      )
    );
    setReviewingOrderId(null);
    setReviewComment("");
  }

  function updateServicePrice(id: string, value: string) {
    const clean = Number(toEnglishDigits(value));
    if (isNaN(clean) || clean < 0) return;
    setServices((prev) =>
      prev.map((s) => (s.id === id ? { ...s, price: clean } : s))
    );
  }

async function handleAddService(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const supabase = getClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      alert("يجب تسجيل الدخول أولاً");
      return;
    }

    const categories: Record<string, string> = {
      "تنظيف": "cleaning",
      "منزلي": "cleaning",
      "ضيافة": "hospitality",
      "قهوجي": "coffee",
      "استقبال": "reception",
      "مناسبات": "events",
      "هدايا": "gifts",
      "هدايا وورود وتوزيعات": "gifts"
    };

    const category = categories[newTag.trim()];
    const price = Number(toEnglishDigits(newPrice));

    if (!category || !Number.isFinite(price) || price <= 0) {
      alert("تحققي من التصنيف والسعر");
      return;
    }

    const { data, error } = await supabase
      .from("services")
      .insert({
        provider_id: user.id,
        category_slug: category,
        title: newTitle.trim(),
        description: newDesc.trim(),
        price: price,
        is_available: true
      })
      .select()
      .single();

    if (error) {
      alert(error.message);
      return;
    }

    setServices((prev) => [...prev, {
      id: data.id,
      title: data.title,
      tag: newTag.trim(),
      price: Number(data.price),
      desc: data.description || "",
      rating: "جديد"
    }]);

    setNewTitle("");
    setNewDesc("");
    setNewPrice("400");
    setSuccessMessage("تم حفظ الخدمة بنجاح");
  }
  function handleResetDemoData() {
    setServices(initialServices);
    setBookings([]);
    localStorage.removeItem(STORAGE_SERVICES_KEY);
    localStorage.removeItem(STORAGE_BOOKINGS_KEY);
    setSuccessMessage("تمت إعادة ضبط البيانات التجريبية بنجاح.");
  }

  const filteredServices = services.filter((item) => {
    const matchesTag = activeFilter === "الكل" || item.tag === activeFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.desc.toLowerCase().includes(q) ||
      item.tag.toLowerCase().includes(q);
    return matchesTag && matchesSearch;
  });


  return (
    <div dir="rtl" className="min-h-screen bg-[#F7F3EB] text-[#0F2E22]">
      <header className="sticky top-0 z-30 border-b border-[#D8CEBC] bg-[#FBF8F3]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F2E22] text-lg font-bold text-[#D4AF37] shadow-sm">
              خ
            </div>
            <div>
              <span className="block text-xl font-extrabold tracking-tight text-[#0F2E22]">
                خِدمة
              </span>
              <span className="block text-xs font-semibold text-[#3E5248]">
                منصة خدمات المناسبات والمنازل
              </span>
            </div>
          </div>

          <nav className="hidden items-center gap-6 text-sm font-bold text-[#0F2E22] md:flex">
            <Link href="#services" className="hover:text-[#B88B1E]">
              الخدمات
            </Link>
            <Link href="#orders" className="hover:text-[#B88B1E]">
              طلباتي (<span dir="ltr">{bookings.length}</span>)
            </Link>
            <Link href="#how-it-works" className="hover:text-[#B88B1E]">
              كيف تعمل المنصة
            </Link>
          </nav>

          <div className="flex flex-wrap items-center gap-2.5">
            <AuthControls role={accountRole} onRoleChange={setAccountRole} />
            {isProvider && (<button
              onClick={() => setShowProviderPanel(true)}
              className="cursor-pointer rounded-xl border border-[#B88B1E] bg-[#FBF8F3] px-4 py-2 text-sm font-bold text-[#0F2E22] transition hover:bg-[#F1E9D8]"
            >
              لوحة مقدم الخدمة
            </button>)}
            <Link
              href="#services"
              className="rounded-xl bg-[#0F2E22] px-4 py-2 text-sm font-bold text-[#FBF8F3] shadow-sm transition hover:bg-[#184332]"
            >
              استكشف الخدمات
            </Link>
          </div>
        </div>
      </header>

      {successMessage && (
        <div className="mx-auto mt-4 max-w-6xl px-4 sm:px-6">
          <div className="flex items-center justify-between rounded-2xl border border-[#D4AF37]/60 bg-[#0F2E22] px-5 py-3 text-sm font-bold text-[#FBF8F3] shadow">
            <span>✅ {successMessage}</span>
            <Link
              href="#orders"
              className="text-[#E8C863] underline hover:text-white"
            >
              متابعة الطلب
            </Link>
          </div>
        </div>
      )}

      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/40 bg-[#0F2E22] px-4 py-1.5 text-xs font-bold text-[#E8C863]">
              <span>نموذج أولي تفاعلي • منصة سعودية</span>
            </div>

            <h1 className="text-4xl font-black leading-tight text-[#0F2E22] sm:text-5xl">
              خِدمة — <span className="text-[#B88B1E]">فخامة مناسباتك</span>{" "}
              وراحة منزلك في مكان واحد
            </h1>

            <p className="max-w-2xl text-base font-medium leading-relaxed text-[#264236] sm:text-lg">
              منصة سعودية تربط العملاء بمقدمي خدمات المناسبات والخدمات المنزلية
              الموثوقين؛ تصفح الأسعار والتقييمات، احجز بسهولة، وتابع طلبك خطوة
              بخطوة.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="#services"
                className="rounded-2xl bg-[#0F2E22] px-7 py-3.5 text-base font-bold text-[#FBF8F3] shadow-md transition hover:bg-[#184332]"
              >
                استكشف الخدمات
              </Link>
              {isProvider && (<button
                onClick={() => setShowProviderPanel(true)}
                className="cursor-pointer rounded-2xl border border-[#B88B1E] bg-[#FBF8F3] px-6 py-3.5 text-base font-bold text-[#0F2E22] transition hover:bg-[#F1E9D8]"
              >
                إدارة الأسعار والخدمات
              </button>)}
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-[#DFD5C3] pt-6 text-center sm:text-right">
              <div>
                <div className="text-2xl font-extrabold text-[#0F2E22]" dir="ltr">
                  +{services.length}
                </div>
                <div className="text-sm font-semibold text-[#3E5248]">
                  تصنيفات خدمات رئيسية
                </div>
              </div>
              <div>
                <div className="text-2xl font-extrabold text-[#B88B1E]" dir="ltr">
                  4.9★
                </div>
                <div className="text-sm font-semibold text-[#3E5248]">
                  تقييمات موثوقة
                </div>
              </div>
              <div>
                <div className="text-2xl font-extrabold text-[#0F2E22]">فوري</div>
                <div className="text-sm font-semibold text-[#3E5248]">
                  حجز وتأكيد واضح
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-3xl border-2 border-[#D4AF37] bg-[#0F2E22] p-6 text-[#FBF8F3] shadow-xl">

              <div className="flex items-center justify-between gap-3 border-b border-[#D4AF37]/50 pb-5">
                <div>
                  <span className="text-sm font-semibold text-[#E8C863]">
                    تجربة حجز سهلة
                  </span>
                  <h2 className="mt-2 text-2xl font-bold text-white">
                    خدماتك أقرب إليك
                  </h2>
                </div>

                <span className="shrink-0 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-2 text-xs font-bold text-[#E8C863]">
                  متاح اليوم
                </span>
              </div>

              <div className="mt-5 space-y-3">
                {[
                  "القهوة والضيافة",
                  "المناسبات والاستقبال",
                  "الهدايا والورود والتوزيعات",
                  "التنظيف والعناية المنزلية",
                ].map((service) => (
                  <div
                    key={service}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#D4AF37]/40 bg-white/5 px-4 py-4"
                  >
                    <span className="font-bold text-white">
                      {service}
                    </span>
                    <span className="text-[#D4AF37]">
                      ✓
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-6 border-t border-[#D4AF37]/50 pt-5">
                <p className="mb-4 text-center text-lg font-bold text-[#E8C863]">
                  خيارات تناسب ميزانيتك
                </p>

                <Link
                  href="#services"
                  className="block w-full rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-5 py-3 text-center font-bold text-[#0F2E22] transition hover:bg-[#E8C863]"
                >
                  استكشف الخدمات
                </Link>
              </div>

            </div>
          </div>
        </div>
      </section>

      <section
        id="services"
        className="border-t border-[#E2D8C6] bg-[#FBF8F3] py-16"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="text-sm font-bold tracking-wide text-[#B88B1E]">
                الخدمات الأساسية
              </span>
              <h2 className="mt-1 text-3xl font-extrabold text-[#0F2E22]">
                اختر الخدمة التي تناسب مناسبتك أو منزلك
              </h2>
            </div>
            <p className="max-w-md text-sm font-semibold text-[#264236]">
              صفّ الخدمات حسب التصنيف أو ابحث بالاسم، وعدّل الأسعار من لوحة
              مقدم الخدمة.
            </p>
          </div>

          <div className="mb-8 flex flex-col gap-4 rounded-2xl border border-[#E2D8C6] bg-[#F7F3EB] p-4 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {filterTabs.map((tab) => {
                const active = activeFilter === tab;
                return (
                  <button
                    key={tab}
                    onClick={() => setActiveFilter(tab)}
                    className={`cursor-pointer rounded-xl px-4 py-2 text-sm font-bold transition ${
                      active
                        ? "bg-[#0F2E22] text-[#E8C863] shadow-sm"
                        : "bg-white text-[#0F2E22] hover:bg-[#EFE8D8]"
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>

            <div className="w-full md:w-72">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن خدمة (مثال: قهوجي، مناسبات)..."
                className="w-full rounded-xl border border-[#D8CEBC] bg-white px-4 py-2.5 text-sm font-medium outline-none focus:border-[#B88B1E]"
              />
            </div>
          </div>

          {filteredServices.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBBFA9] bg-[#F7F3EB] p-10 text-center text-base font-semibold text-[#3E5248]">
              لا توجد خدمات مطابقة لبحثك الحالي. جرّب اختيار «الكل» أو مسح كلمة
              البحث.
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredServices.map((item) => (
                <div
                  key={item.id}
                  className="group flex flex-col justify-between rounded-2xl border border-[#DFD5C3] bg-[#F7F3EB] p-6 transition hover:-translate-y-0.5 hover:border-[#B88B1E] hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-block rounded-lg bg-[#0F2E22] px-3 py-1 text-xs font-bold text-[#E8C863]">
                        {item.tag}
                      </span>
                      <span
                        className="text-sm font-bold text-[#B88B1E]"
                        dir="ltr"
                      >
                        ★ {item.rating}
                      </span>
                    </div>
                    <h3 className="mt-4 text-xl font-extrabold text-[#0F2E22] group-hover:text-[#B88B1E]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm font-medium leading-relaxed text-[#264236]">
                      {item.desc}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-[#E5DCCB] pt-4">
                    <span className="text-base font-extrabold text-[#0F2E22]">
                      من <span dir="ltr">{item.price}</span> ر.س
                    </span>
                    <button
                      onClick={() => openBooking(item)}
                      className="cursor-pointer rounded-xl bg-[#0F2E22] px-4 py-2 text-sm font-bold text-[#FBF8F3] transition hover:bg-[#B88B1E] hover:text-[#0F2E22]"
                    >
                      احجز الخدمة ←
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section id="orders" className="border-t border-[#E2D8C6] py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-sm font-bold tracking-wide text-[#B88B1E]">
                لوحة المتابعة والتقييم التفاعلية
              </span>
              <h2 className="mt-1 text-3xl font-extrabold text-[#0F2E22]">
                طلباتك وحجوزاتك الحالية
              </h2>
            </div>

            {bookings.length > 0 && (
              <button
                onClick={handleResetDemoData}
                className="cursor-pointer rounded-xl border border-[#D8CEBC] bg-[#FBF8F3] px-4 py-2 text-sm font-bold text-[#264236] transition hover:border-[#B88B1E] hover:text-[#0F2E22]"
              >
                إعادة ضبط البيانات
              </button>
            )}
          </div>

          {bookings.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#CBBFA9] bg-[#FBF8F3] p-10 text-center">
              <p className="text-base font-semibold text-[#3E5248]">
                لا توجد طلبات حتى الآن. اختر أي خدمة من الأعلى واضغط «احجز
                الخدمة» لتجربة دورة الطلب والتقييم.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {bookings.map((order) => (
                <div
                  key={order.id}
                  className="rounded-2xl border border-[#CFC4AE] bg-[#FBF8F3] p-6 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <span className="text-sm font-bold text-[#3E5248]">
                        رقم الطلب:{" "}
                        <span className="text-[#0F2E22]" dir="ltr">
                          {order.id}
                        </span>
                      </span>
                      <h3 className="mt-1 text-xl font-black text-[#0F2E22]">
                        {order.serviceTitle}
                      </h3>
                    </div>
                    <span className="rounded-full bg-[#0F2E22] px-4 py-1.5 text-sm font-bold text-[#E8C863]">
                      {order.status}
                    </span>
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-3 text-sm font-semibold text-[#0F2E22] sm:grid-cols-2">
                    <div className="rounded-xl bg-[#F7F3EB] px-3.5 py-2.5">
                      📅 <strong className="font-extrabold">التاريخ:</strong>{" "}
                      <span className="font-bold" dir="ltr">
                        {order.date}
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#F7F3EB] px-3.5 py-2.5">
                      ⏰ <strong className="font-extrabold">الوقت:</strong>{" "}
                      <span className="font-bold" dir="ltr">
                        {order.time}
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#F7F3EB] px-3.5 py-2.5">
                      📍 <strong className="font-extrabold">الموقع:</strong>{" "}
                      <span className="font-bold">{order.location}</span>
                    </div>
                    <div className="rounded-xl bg-[#F7F3EB] px-3.5 py-2.5 text-[#0F2E22]">
                      💰{" "}
                      <strong className="font-extrabold">السعر التقديري:</strong>{" "}
                      <span className="font-extrabold text-[#B88B1E]" dir="ltr">
                        {order.price}
                      </span>{" "}
                      ر.س
                    </div>
                  </div>

                  {order.notes && (
                    <p className="mt-3 rounded-xl bg-[#F7F3EB] px-4 py-2.5 text-sm font-semibold text-[#0F2E22]">
                      <strong className="font-extrabold">ملاحظات:</strong>{" "}
                      {order.notes}
                    </p>
                  )}

                  {order.reviewStars && (
                    <div className="mt-4 rounded-xl border border-[#D4AF37]/50 bg-[#F7F3EB] px-4 py-3 text-sm">
                      <div
                        className="text-base font-extrabold text-[#B88B1E]"
                        dir="ltr"
                      >
                        {"★".repeat(order.reviewStars)}
                        {"☆".repeat(5 - order.reviewStars)} ({order.reviewStars}
                        /5)
                      </div>
                      {order.reviewComment && (
                        <p className="mt-1 font-bold text-[#0F2E22]">
                          «{order.reviewComment}»
                        </p>
                      )}
                    </div>
                  )}

                  <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E5DCCB] pt-4">
                    {order.status === "مكتمل" && (
                      <button
                        onClick={() =>
                          openReviewModal(
                            order.id,
                            order.reviewStars,
                            order.reviewComment
                          )
                        }
                        className="cursor-pointer rounded-xl bg-[#0F2E22] px-4 py-2 text-sm font-bold text-[#E8C863] transition hover:bg-[#184332]"
                      >
                        {order.reviewStars ? "تعديل التقييم" : "قيّم الخدمة ★"}
                      </button>
                    )}

{isProvider &&
  ["جديد", "مؤكد", "جار التنفيذ"].includes(order.status) && (
    <button
      onClick={() => advanceStatus(order.id)}
      className="cursor-pointer rounded-xl bg-[#0F2E22] px-4 py-2 text-sm text-white"
    >
      {order.status === "جديد"
        ? "قبول الحجز"
        : order.status === "مؤكد"
        ? "بدء تنفيذ الخدمة"
        : "إنهاء الخدمة"}
    </button>
)}                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section id="how-it-works" className="pb-16">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-[#DFD5C3] bg-[#FBF8F3] p-8">
            <h2 className="text-2xl font-extrabold text-[#0F2E22]">
              كيف تعمل «خِدمة»؟
            </h2>
            <ul className="mt-5 space-y-4 text-base font-medium leading-relaxed text-[#264236]">
              <li>
                <strong className="font-extrabold text-[#0F2E22]">
                  1. اختر الخدمة:
                </strong>{" "}
                تصفح خدمات المناسبات والمنازل وقارن الأسعار والتقييمات.
              </li>
              <li>
                <strong className="font-extrabold text-[#0F2E22]">
                  2. حدد الموعد والموقع:
                </strong>{" "}
                اختر التاريخ والوقت والموقع وأضف ملاحظاتك.
              </li>
              <li>
                <strong className="font-extrabold text-[#0F2E22]">
                  3. تابع حالة الطلب:
                </strong>{" "}
                من جديد ومؤكد وجارٍ التنفيذ حتى مكتمل، ثم قيّم التجربة.
              </li>
            </ul>
          </div>

          <div
            id="provider" hidden={!isProvider}
            className="rounded-3xl bg-[#0F2E22] p-8 text-[#FBF8F3]"
          >
            <span className="text-sm font-bold text-[#E8C863]">
              لمقدمي الخدمات وصاحب المشروع
            </span>
            <h2 className="mt-1 text-2xl font-extrabold">
              تحكم بأسعارك وخدماتك وحجوزاتك
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#DFD7C5]">
              عدّل أسعار الخدمات في أي وقت، أضف خدمات جديدة، واستقبل الطلبات
              وتابع حالتها مباشرة من لوحة واحدة.
            </p>
            <div className="mt-6">
              {isProvider && (<button
                onClick={() => setShowProviderPanel(true)}
                className="cursor-pointer rounded-xl bg-[#D4AF37] px-6 py-3 text-sm font-bold text-[#0F2E22] transition hover:bg-[#E3C152]"
              >
                فتح لوحة مقدم الخدمة
              </button>)}
            </div>
          </div>
        </div>
      </section>

      {selectedService && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2E22]/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl border border-[#D4AF37]/50 bg-[#FBF8F3] p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#E2D8C6] pb-4">
              <div>
                <span className="text-sm font-bold text-[#B88B1E]">
                  إتمام طلب الحجز
                </span>
                <h3 className="text-2xl font-extrabold text-[#0F2E22]">
                  {selectedService.title}
                </h3>
              </div>
              <button
                onClick={closeBooking}
                className="cursor-pointer rounded-lg px-2 py-1 text-xl font-bold text-[#5C6B62] hover:text-[#0F2E22]"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleConfirmBooking} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-extrabold text-[#0F2E22]">
                  التاريخ (YYYY - MM - DD)
                </label>
                <div dir="ltr" className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="2026"
                    value={year}
                    onChange={(e) =>
                      setYear(toEnglishDigits(e.target.value).replace(/\D/g, ""))
                    }
                    className="rounded-xl border border-[#D8CEBC] bg-white px-3 py-2.5 text-center text-base font-bold text-[#0F2E22] outline-none focus:border-[#B88B1E]"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={2}
                    placeholder="12"
                    value={month}
                    onChange={(e) =>
                      setMonth(
                        toEnglishDigits(e.target.value).replace(/\D/g, "")
                      )
                    }
                    className="rounded-xl border border-[#D8CEBC] bg-white px-3 py-2.5 text-center text-base font-bold text-[#0F2E22] outline-none focus:border-[#B88B1E]"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={2}
                    placeholder="24"
                    value={day}
                    onChange={(e) =>
                      setDay(toEnglishDigits(e.target.value).replace(/\D/g, ""))
                    }
                    className="rounded-xl border border-[#D8CEBC] bg-white px-3 py-2.5 text-center text-base font-bold text-[#0F2E22] outline-none focus:border-[#B88B1E]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-extrabold text-[#0F2E22]">
                  الوقت
                </label>
                <div dir="ltr" className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={5}
                    placeholder="12:50"
                    value={time}
                    onChange={(e) =>
                      setTime(
                        toEnglishDigits(e.target.value).replace(/[^0-9:]/g, "")
                      )
                    }
                    className="flex-1 rounded-xl border border-[#D8CEBC] bg-white px-3 py-2.5 text-center text-base font-bold text-[#0F2E22] outline-none focus:border-[#B88B1E]"
                  />
                  <select
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                    className="rounded-xl border border-[#D8CEBC] bg-white px-4 py-2.5 text-base font-bold text-[#0F2E22] outline-none focus:border-[#B88B1E]"
                  >
                    <option value="ص">ص</option>
                    <option value="م">م</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-extrabold text-[#0F2E22]">
                  المدينة / الحي
                </label>
                <input
                  type="text"
                  required
                  placeholder="مثال: جدة - حي الشاطئ"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2.5 text-base font-medium text-[#0F2E22] outline-none focus:border-[#B88B1E]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-extrabold text-[#0F2E22]">
                  ملاحظات إضافية (اختياري)
                </label>
                <textarea
                  rows={2}
                  placeholder="عدد الضيوف أو أي طلبات خاصة..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2.5 text-sm font-medium text-[#0F2E22] outline-none focus:border-[#B88B1E]"
                />
              </div>

              <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F7F3EB] px-4 py-3 text-sm">
                <span className="font-extrabold text-[#0F2E22]">
                  السعر التقديري (قابل للتعديل):
                </span>
                <div dir="ltr" className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={customPrice}
                    onChange={(e) =>
                      setCustomPrice(
                        toEnglishDigits(e.target.value).replace(/\D/g, "")
                      )
                    }
                    className="w-24 rounded-xl border border-[#D8CEBC] bg-white px-3 py-1.5 text-center text-base font-extrabold text-[#0F2E22] outline-none focus:border-[#B88B1E]"
                  />
                  <span className="text-sm font-bold text-[#0F2E22]">ر.س</span>
                </div>
              </div>
<label className="flex items-start gap-2 rounded-xl border border-[#D8CEBC] p-3 text-sm text-[#0F2E22]">
  <input
    type="checkbox"
    name="termsAccepted"
    required
    className="mt-1 accent-[#0F2E22]"
  />
  <span>
    أوافق على الشروط والأحكام وسياسة العربون والإلغاء والاسترداد.
  </span>
</label>
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 cursor-pointer rounded-xl bg-[#0F2E22] py-3 text-base font-bold text-[#FBF8F3] transition hover:bg-[#184332]"
                >
                  تأكيد الحجز
                </button>
                <button
                  type="button"
                  onClick={closeBooking}
                  className="cursor-pointer rounded-xl border border-[#D8CEBC] px-5 py-3 text-sm font-bold text-[#3E5248] hover:bg-white"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {reviewingOrderId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2E22]/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-[#D4AF37]/50 bg-[#FBF8F3] p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#E2D8C6] pb-4">
              <div>
                <span className="text-sm font-bold text-[#B88B1E]">
                  تقييم التجربة
                </span>
                <h3 className="text-xl font-extrabold text-[#0F2E22]">
                  كيف كانت تجربتك مع «خِدمة»؟
                </h3>
              </div>
              <button
                onClick={() => setReviewingOrderId(null)}
                className="cursor-pointer rounded-lg px-2 py-1 text-xl font-bold text-[#5C6B62] hover:text-[#0F2E22]"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveReview} className="mt-5 space-y-4">
              <div>
                <label className="mb-2 block text-sm font-extrabold text-[#0F2E22]">
                  اختر التقييم (من 1 إلى 5 نجوم):
                </label>
                <div dir="ltr" className="flex items-center justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <button
                      type="button"
                      key={num}
                      onClick={() => setStars(num)}
                      className={`cursor-pointer rounded-xl px-3.5 py-2 text-lg font-bold transition ${
                        num <= stars
                          ? "bg-[#0F2E22] text-[#E8C863]"
                          : "bg-white text-[#9AA59F] border border-[#D8CEBC]"
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-extrabold text-[#0F2E22]">
                  تعليقك (اختياري)
                </label>
                <textarea
                  rows={3}
                  placeholder="اكتب ملاحظتك عن جودة الخدمة والالتزام بالموعد..."
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2.5 text-sm font-medium text-[#0F2E22] outline-none focus:border-[#B88B1E]"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 cursor-pointer rounded-xl bg-[#0F2E22] py-3 text-base font-bold text-[#FBF8F3] transition hover:bg-[#184332]"
                >
                  حفظ التقييم
                </button>
                <button
                  type="button"
                  onClick={() => setReviewingOrderId(null)}
                  className="cursor-pointer rounded-xl border border-[#D8CEBC] px-5 py-3 text-sm font-bold text-[#3E5248] hover:bg-white"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isProvider && showProviderPanel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2E22]/75 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#D4AF37]/50 bg-[#FBF8F3] p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#E2D8C6] pb-4">
              <div>
                <span className="text-sm font-bold text-[#B88B1E]">
                  إدارة صاحب المشروع / مقدم الخدمة
                </span>
                <h3 className="text-2xl font-extrabold text-[#0F2E22]">
                  تعديل الأسعار وإضافة الخدمات
                </h3>
              </div>
              <button
                onClick={() => setShowProviderPanel(false)}
                className="cursor-pointer rounded-lg px-2 py-1 text-xl font-bold text-[#5C6B62] hover:text-[#0F2E22]"
              >
                ×
              </button>
            </div>

            <div className="mt-5 space-y-3">
              <h4 className="text-sm font-extrabold text-[#0F2E22]">
                الأسعار الحالية (عدّل أي رقم وسيظهر فورًا ويُحفظ تلقائيًا):
              </h4>
              {services.map((srv) => (
                <div
                  key={srv.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFD5C3] bg-white px-4 py-3"
                >
                  <div>
                    <div className="text-base font-extrabold text-[#0F2E22]">
                      {srv.title}
                    </div>
                    <div className="text-xs font-bold text-[#3E5248]">
                      {srv.tag}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      value={srv.price}
                      onChange={(e) =>
                        updateServicePrice(srv.id, e.target.value)
                      }
                      className="w-24 rounded-xl border border-[#D8CEBC] bg-[#F7F3EB] px-3 py-1.5 text-center text-base font-extrabold text-[#0F2E22] outline-none focus:border-[#B88B1E]"
                    />
                    <span className="text-sm font-bold text-[#0F2E22]">ر.س</span>
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddService}
              className="mt-6 rounded-2xl border border-dashed border-[#CBBFA9] bg-[#F7F3EB] p-4"
            >
              <h4 className="mb-3 text-sm font-extrabold text-[#0F2E22]">
                + إضافة خدمة جديدة للمنصة
              </h4>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  placeholder="اسم الخدمة"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm font-medium outline-none focus:border-[#B88B1E]"
                />
                <input
                  type="text"
                  placeholder="التصنيف (مناسبات / ضيافة / هدايا / منزلي)"
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  className="rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm font-medium outline-none focus:border-[#B88B1E]"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  placeholder="السعر"
                  value={newPrice}
                  onChange={(e) =>
                    setNewPrice(
                      toEnglishDigits(e.target.value).replace(/\D/g, "")
                    )
                  }
                  className="rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-center text-sm font-bold outline-none focus:border-[#B88B1E]"
                />
              </div>
              <input
                type="text"
                placeholder="وصف مختصر للخدمة..."
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                className="mt-3 w-full rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-sm font-medium outline-none focus:border-[#B88B1E]"
              />
              <button
                type="submit"
                className="mt-3 cursor-pointer rounded-xl bg-[#0F2E22] px-5 py-2 text-sm font-bold text-[#FBF8F3] hover:bg-[#184332]"
              >
                إضافة الخدمة الآن
              </button>
            </form>

            <div className="mt-5 flex justify-end">
              <button
                onClick={() => setShowProviderPanel(false)}
                className="cursor-pointer rounded-xl bg-[#D4AF37] px-6 py-2.5 text-sm font-bold text-[#0F2E22] hover:bg-[#E3C152]"
              >
                حفظ وإغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
/** Shapes of the JSON returned by the API (dates arrive as ISO strings). */

export type MemberRole = 'owner' | 'manager' | 'staff';
export type User = { id: string; email: string; fullName: string; phone: string | null; avatarUrl: string | null };
export type Membership = { salonId: string; salonName: string; salonSlug: string; salonStatus: SalonStatus; role: MemberRole; staffId: string | null };
export type Me = { user: User; memberships: Membership[] };

export type SalonStatus = 'draft' | 'published' | 'suspended';
export type Category = { id: string; slug: string; name: string; description: string; icon: string; salonCount?: number };

export type SalonCard = {
  id: string; slug: string; name: string; tagline: string; city: string; area: string; accentColor: string; coverImageUrl: string | null;
  ratingAverage: number; ratingCount: number; currency: string; minPrice: number; serviceCount?: number; categories?: string[]; isFavorite?: boolean;
};
export type SearchResult = { items: SalonCard[]; total: number; page: number; pageSize: number; pages: number };

export type OpeningHours = { weekday: number; opensAt: number; closesAt: number };
export type MenuService = { id: string; name: string; description: string; durationMinutes: number; price: number; staffIds: string[] };
export type SalonPage = {
  salon: {
    id: string; slug: string; name: string; tagline: string; description: string; phone: string; email: string; addressLine: string; area: string;
    city: string; timezone: string; currency: string; accentColor: string; coverImageUrl: string | null; ratingAverage: number; ratingCount: number;
    cancellationNoticeHours: number; maxAdvanceDays: number;
  };
  hours: OpeningHours[];
  categories: { slug: string; name: string; services: MenuService[] }[];
  team: { id: string; name: string; title: string; bio: string; color: string; serviceIds: string[] }[];
  ratingDistribution: { rating: number; count: number }[];
  isFavorite: boolean;
};
export type PublicReview = { id: string; rating: number; comment: string; reply: string | null; repliedAt: string | null; createdAt: string; author: string };

export type BookingStatus = 'confirmed' | 'completed' | 'no_show' | 'cancelled';
export type BookingItem = {
  id: string; serviceId: string; staffId: string; staffRequested: boolean; serviceName: string; staffName: string; durationMinutes: number;
  price: number; position: number; startsAt: string; endsAt: string; blockedUntil: string; blocksTime: boolean;
};
export type BookingEvent = { id: string; type: string; actorRole: string; details: Record<string, unknown>; createdAt: string };
export type Booking = {
  id: string; reference: string; salonId: string; customerId: string; status: BookingStatus; startsAt: string; endsAt: string; totalPrice: number;
  currency: string; customerNote: string; cancelledBy: 'customer' | 'salon' | null; cancellationReason: string | null; cancelledAt: string | null;
  createdAt: string; items: BookingItem[];
};
export type BookingDetail = Booking & {
  salon: { id: string; name: string; slug: string; addressLine: string; area: string; city: string; phone: string; timezone: string; accentColor: string; cancellationNoticeHours: number };
  customer: { id: string; fullName: string; email: string; phone: string | null };
  events: BookingEvent[];
  review: { id: string; rating: number; comment: string; reply: string | null } | null;
};
export type MyBooking = Booking & {
  salon: { name: string; slug: string; city: string; area: string; accentColor: string; timezone: string; cancellationNoticeHours: number };
  review: { id: string; rating: number } | null;
};

export type Slot = { startsAt: string; endsAt: string; time: number; assignments: { serviceId: string; staffId: string; staffName: string }[] };
export type DayAvailability = { date: string; available: boolean; count: number; firstStartsAt: string | null };
export type CartLine = { serviceId: string; staffId: string | null };

export type WaitlistEntry = { id: string; date: string; status: 'waiting' | 'notified'; notifiedAt: string | null; salonName: string; salonSlug: string; serviceName: string };

export type ManagedSalon = {
  id: string; slug: string; name: string; tagline: string; description: string; phone: string; email: string; addressLine: string; area: string; city: string;
  timezone: string; currency: string; accentColor: string; coverImageUrl: string | null; status: SalonStatus; slotIntervalMinutes: number; minLeadMinutes: number;
  maxAdvanceDays: number; cancellationNoticeHours: number; ratingAverage: number; ratingCount: number; hours: OpeningHours[];
};
export type ManagedService = {
  id: string; categoryId: string; categoryName: string; name: string; description: string; durationMinutes: number; bufferMinutes: number;
  price: number; isActive: boolean; staffIds: string[];
};
export type Shift = { weekday: number; startMinute: number; endMinute: number };
export type StaffMember = {
  id: string; name: string; title: string; email: string | null; phone: string | null; bio: string; color: string; isActive: boolean;
  serviceIds: string[]; shifts: Shift[];
};
export type TimeOff = { id: string; staffId: string; staffName: string; startsAt: string; endsAt: string; reason: string };
export type Checklist = { status: SalonStatus; ready: boolean; items: { key: string; label: string; done: boolean }[] };

export type ClientSummary = {
  customerId: string; fullName: string; email: string; phone: string | null; visits: number; completed: number; noShows: number;
  cancellations: number; totalSpent: number; lastVisit: string | null; nextVisit: string | null; firstSeen: string;
};
export type ClientDetail = ClientSummary & {
  notes: string;
  history: { id: string; reference: string; status: BookingStatus; startsAt: string; totalPrice: number; services: string }[];
  reviews: { rating: number; comment: string; createdAt: string }[];
};

export type Analytics = {
  range: { from: string; to: string; days: number };
  currency: string;
  totals: {
    bookings: number; completed: number; cancelled: number; noShows: number; revenue: number; clients: number; cancellationRate: number;
    noShowRate: number; averageTicket: number; newClients: number; returningClients: number;
  };
  upcoming: { bookings: number; expectedRevenue: number };
  rating: { average: number; count: number };
  series: { date: string; bookings: number; revenue: number }[];
  topServices: { serviceId: string; name: string; count: number; revenue: number }[];
  staff: { id: string; name: string; color: string; scheduledMinutes: number; bookedMinutes: number; appointments: number; revenue: number; utilisation: number }[];
};

export type CalendarDay = {
  date: string;
  timezone: string;
  staff: { id: string; name: string; title: string; color: string; shifts: { startMinute: number; endMinute: number }[]; timeOff: { startsAt: string; endsAt: string }[] }[];
  appointments: {
    itemId: string; bookingId: string; reference: string; status: BookingStatus; staffId: string; serviceName: string; startsAt: string; endsAt: string;
    blockedUntil: string; price: number; customerId: string; customerName: string; customerPhone: string | null; note: string;
  }[];
};
export type SalonBooking = Booking & { customer: { name: string; email: string; phone: string | null } };

export type SalonReview = { id: string; rating: number; comment: string; reply: string | null; repliedAt: string | null; createdAt: string; bookingId: string; reference: string; customerName: string };
export type Member = { id: string; email: string; role: MemberRole; status: 'active' | 'invited'; staffId: string | null; staffName: string | null; fullName: string | null; createdAt: string };
export type OutboxRow = {
  id: string; topic: string; recipient: string; subject: string; status: 'pending' | 'processing' | 'sent' | 'dead'; attempts: number;
  provider: string | null; lastError: string | null; createdAt: string; sentAt: string | null; bookingId: string | null;
};

import { NotificationList } from "@/components/student/notification-list";
import { prisma } from "@/lib/db";
import { requireStudentPage } from "@/lib/student/access";

export default async function NotificationsPage() {
  const { session, messages } = await requireStudentPage();
  const notifications = await prisma.notification.findMany({ where: { recipientId: session.id }, select: { id: true, title: true, body: true, status: true, createdAt: true }, orderBy: { createdAt: "desc" } });
  return <section className="max-w-4xl px-4 py-8 sm:px-8"><h1 className="text-3xl font-black text-emerald-950">{messages.notifications.title}</h1><p className="mt-3 text-stone-600">{messages.notifications.subtitle}</p><NotificationList messages={messages} notifications={notifications.map((notification) => ({ ...notification, createdAt: notification.createdAt.toISOString() }))} /></section>;
}

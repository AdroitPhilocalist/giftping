import { OrderDashboard } from "@/components/admin/OrderDashboard";
import { parseOrderFilters } from "@/lib/admin/order-filters";
import { listAdminOrders } from "@/lib/db/admin-orders";

export const metadata = { title: "Orders — GiftPing Admin" };

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = parseOrderFilters(await searchParams);
  const data = await listAdminOrders(filters);
  return <OrderDashboard filters={filters} data={data} />;
}

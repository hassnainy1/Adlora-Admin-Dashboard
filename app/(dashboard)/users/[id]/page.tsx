import { notFound } from "next/navigation";
import { UserDetail } from "@/components/users/user-detail";

export const metadata = { title: "User detail" };

export default async function UserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) notFound();

  return <UserDetail id={numericId} />;
}

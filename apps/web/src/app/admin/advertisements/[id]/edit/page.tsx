import { AdvertisementForm } from "@/components/admin/AdvertisementForm";

export default async function AdminAdvertisementEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdvertisementForm mode="edit" advertisementId={id} />;
}

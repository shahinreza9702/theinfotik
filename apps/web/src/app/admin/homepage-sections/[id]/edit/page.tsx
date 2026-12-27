import { HomepageSectionForm } from "@/components/admin/HomepageSectionForm";

export default async function AdminHomepageSectionEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <HomepageSectionForm mode="edit" sectionId={(await params).id} />;
}

import StudioWorkspace from "@/components/StudioWorkspace";

export const metadata = {
  title: "Studio IDE",
  description: "Dual-mode Form + LaTeX Code resume IDE with instant PDF preview, SyncTeX, and ATS Inspector.",
};

export default async function StudioPage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string }>;
}) {
  const params = await searchParams;
  return <StudioWorkspace initialTemplate={params.template} />;
}

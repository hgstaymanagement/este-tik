import { notFound } from "next/navigation";

const STAGES: Record<string, [string, number]> = {
  deals: ["Deals", 5],
};

export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const entry = STAGES[section];
  if (!entry) notFound();
  return (
    <section className="tile">
      <h2>{entry[0]}</h2>
      <p className="empty">This section is built in Stage {entry[1]} of the roadmap.</p>
    </section>
  );
}

import { MatchCentre } from '@/components/match/MatchCentre';

interface MatchPageProps {
  params: Promise<{ id: string }>;
}

export default async function MatchPage({ params }: MatchPageProps) {
  const { id } = await params;
  return <MatchCentre matchId={decodeURIComponent(id)} />;
}

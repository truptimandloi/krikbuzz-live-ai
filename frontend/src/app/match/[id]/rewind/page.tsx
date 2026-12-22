import { MatchRewindStudio } from '@/components/rewind/MatchRewindStudio';

interface RewindPageProps {
  params: Promise<{ id: string }>;
}

export default async function RewindPage({ params }: RewindPageProps) {
  const { id } = await params;
  return <MatchRewindStudio matchId={decodeURIComponent(id)} />;
}

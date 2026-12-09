import { redirect } from 'next/navigation';
import { studioUrl } from '@/lib/studio';

export default async function ProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  redirect(studioUrl(projectId));
}

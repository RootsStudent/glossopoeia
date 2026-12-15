import { redirect } from 'next/navigation';
export default async function LanguageHome({ params }: { params: Promise<{ langId: string }> }) {
  const { langId } = await params;
  redirect(`/l/${langId}/dictionary`);
}

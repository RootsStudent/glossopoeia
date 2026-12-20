import { redirect } from 'next/navigation';

/* Projects are created in the one creation page, as "A language family or project"; the guided set-up and the
   examples are there too. Old links keep working. */
export default async function NewProject({ searchParams }: { searchParams: Promise<{ start?: string; intent?: string }> }) {
  const { start } = await searchParams;
  redirect(start === 'tutorial' ? '/new?start=guided' : start === 'examplish' || start === 'example' ? '/new?start=example' : '/new?what=family');
}

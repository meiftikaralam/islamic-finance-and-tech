
import { loadDoc } from "@/lib/content";
import { Markdown } from "@/components/Markdown";
import { NotFound } from "@/pages/NotFound";

/** Simple markdown content page (about, playbook). */
export function MdPage({ slug }: { slug: string }) {
  const doc = loadDoc("pages", slug);
  if (!doc) return <NotFound />;
  const hasH1 = /^#\s/m.test(doc.body);
  return (
    <article>
      {!hasH1 && <h1>{doc.frontmatter.title}</h1>}
      <Markdown body={doc.body} />
    </article>
  );
}

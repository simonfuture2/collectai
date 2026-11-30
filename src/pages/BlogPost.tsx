import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import LegalPageLayout from "@/components/LegalPageLayout";
import SEO from "@/components/SEO";
import PriceChartingAttribution from "@/components/PriceChartingAttribution";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { usd } from "@/lib/blogRules";

type Item = { id?: number; name?: string; set?: string; cents?: number; prevCents?: number; pct?: number; releaseDate?: string };
type Section = { type: "cards" | "movers" | "sets"; heading: string; items: Item[] };

const BlogPost = () => {
  const { slug = "" } = useParams();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { data: post, isLoading } = useQuery({
    queryKey: ["blog_post", slug],
    queryFn: async () => {
      const { data, error } = await supabase.from("blog_posts").select("id, slug, title, summary, week_start, sections, status, created_at").eq("slug", slug).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const { data: isAdmin } = useQuery({
    queryKey: ["is_admin_me"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;
      const { data } = await supabase.rpc("is_admin", { _user_id: user.id });
      return !!data;
    },
  });
  const act = useMutation({
    mutationFn: async (kind: "hide" | "show" | "delete") => {
      const q = kind === "delete"
        ? supabase.from("blog_posts").delete().eq("id", post!.id)
        : supabase.from("blog_posts").update({ status: kind === "hide" ? "hidden" : "published" }).eq("id", post!.id);
      const { error } = await q;
      if (error) throw error;
      return kind;
    },
    onSuccess: (kind) => {
      qc.invalidateQueries({ queryKey: ["blog_posts"] });
      qc.invalidateQueries({ queryKey: ["blog_post", slug] });
      toast({ title: kind === "delete" ? "Post deleted" : kind === "hide" ? "Post hidden" : "Post published" });
      if (kind === "delete") navigate("/blog");
    },
    onError: (e: Error) => toast({ title: "Couldn't update the post", description: e.message, variant: "destructive" }),
  });

  if (isLoading) return <LegalPageLayout title="Loading…" lastUpdated="">{null}</LegalPageLayout>;
  if (!post) return (
    <LegalPageLayout title="Post not found" lastUpdated="">
      <Link to="/blog" className="text-primary">See all posts</Link>
    </LegalPageLayout>
  );
  const sections = (post.sections as unknown as Section[]) ?? [];
  return (
    <LegalPageLayout title={post.title} lastUpdated={post.week_start}>
      <SEO title={`${post.title} | MyCollectAI`} description={post.summary.slice(0, 155)} path={`/blog/${post.slug}`} noIndex={post.status !== "published"} />
      {isAdmin && (
        <div className="not-prose flex flex-wrap gap-2 rounded-lg border border-border p-3">
          <span className="text-sm text-muted-foreground mr-auto">Admin · {post.status === "hidden" ? "Hidden" : "Published"}</span>
          <Button size="sm" variant="outline" disabled={act.isPending} onClick={() => act.mutate(post.status === "hidden" ? "show" : "hide")}>{post.status === "hidden" ? "Publish" : "Hide"}</Button>
          <Button size="sm" variant="destructive" disabled={act.isPending} onClick={() => { if (confirm("Delete this post?")) act.mutate("delete"); }}>Delete</Button>
        </div>
      )}
      <p className="text-lg text-foreground">{post.summary}</p>
      {sections.map((s) => (
        <section key={s.heading} className="not-prose space-y-3">
          <h2 className="font-display text-xl font-bold text-foreground">{s.heading}</h2>
          <ul className="divide-y divide-border rounded-xl border border-border">
            {s.items.map((it, i) => (
              <li key={i} className="flex items-start justify-between gap-3 p-3">
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{s.type === "sets" ? it.set : it.name}</p>
                  <p className="text-xs text-muted-foreground">{s.type === "sets" ? `Released ${it.releaseDate}` : it.set}</p>
                  {s.type !== "sets" && <PriceChartingAttribution productId={it.id} className="mt-1" />}
                </div>
                {s.type !== "sets" && it.cents != null && (
                  <div className="text-right font-numeric">
                    <p className="font-semibold text-foreground">{usd(it.cents)}</p>
                    {s.type === "movers" && it.prevCents != null && (
                      <p className={it.pct! > 0 ? "text-xs text-emerald-600" : "text-xs text-destructive"}>{usd(it.prevCents)} → {it.pct! > 0 ? "+" : ""}{it.pct}%</p>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="text-xs text-muted-foreground">Prices are ungraded values from PriceCharting at the time of writing. This post was put together automatically from that data.</p>
      <div className="not-prose flex gap-3">
        <Link to="/scan?mode=price"><Button>Check your card's value free</Button></Link>
        <Link to="/blog"><Button variant="outline">All posts</Button></Link>
      </div>
    </LegalPageLayout>
  );
};
export default BlogPost;

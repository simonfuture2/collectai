import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import LegalPageLayout from "@/components/LegalPageLayout";
import SEO from "@/components/SEO";
import { Card, CardContent } from "@/components/ui/card";
import AddSaleFromLink from "@/components/blog/AddSaleFromLink";

const Blog = () => {
  const { data, isLoading, error } = useQuery({
    queryKey: ["blog_posts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("blog_posts").select("slug, title, summary, week_start, game, status, kind, created_at").order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      return data;
    },
  });
  return (
    <LegalPageLayout title="What's new in TCG" lastUpdated={data?.[0]?.week_start ?? "weekly"}>
      <SEO title="What's New in TCG – Weekly Card Market Recap | MyCollectAI" description="Weekly trading card market recaps: chase cards from the newest sets, biggest price moves and the most valuable singles, from PriceCharting data." path="/blog" />
      <p className="text-muted-foreground">A weekly look at the card market from PriceCharting price data, plus big TCG sales as Goldin reports them.</p>
      <AddSaleFromLink />
      {isLoading && <p className="text-sm text-muted-foreground">Loading posts…</p>}
      {error && <p className="text-sm text-destructive">Couldn't load posts. Please refresh.</p>}
      {data && data.length === 0 && <p className="text-sm text-muted-foreground">The first weekly post is coming soon.</p>}
      <div className="not-prose space-y-4">
        {data?.map((p) => (
          <Link key={p.slug} to={`/blog/${p.slug}`} className="block">
            <Card className="border-border transition-colors hover:border-primary/50">
              <CardContent className="space-y-1 p-5">
                <p className="text-xs text-muted-foreground">{p.kind === "sale" ? <span className="font-semibold text-primary">Sale news · {p.created_at.slice(0, 10)}</span> : <>Week of {p.week_start}</>}{p.status === "hidden" ? " · Hidden" : ""}</p>
                <h2 className="font-display text-lg font-bold text-foreground">{p.title}</h2>
                <p className="text-sm text-muted-foreground line-clamp-3">{p.summary}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </LegalPageLayout>
  );
};
export default Blog;

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";

/** Admin-only: post a Goldin sale from an Instagram post (or article) link, with its caption pasted as backup. */
const AddSaleFromLink = () => {
  const nav = useNavigate();
  const qc = useQueryClient();
  const [url, setUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const { data: isAdmin } = useQuery({
    queryKey: ["is_admin_me"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;
      const { data } = await supabase.rpc("is_admin", { _user_id: user.id });
      return !!data;
    },
  });
  if (!isAdmin) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const { data, error } = await supabase.functions.invoke("blog-sales-watch", { body: { url, caption: caption || undefined } });
    setBusy(false);
    if (error) {
      const raw = error instanceof FunctionsHttpError ? await error.context.text() : error.message;
      try { setMsg(JSON.parse(raw).error ?? raw); } catch { setMsg(raw); }
      return;
    }
    const posted = data?.log?.find((l: any) => l.posted);
    const dup = data?.log?.find((l: any) => l.duplicate);
    if (posted) { qc.invalidateQueries({ queryKey: ["blog_posts"] }); nav(`/blog/${posted.slug}`); return; }
    if (dup) { setMsg("That sale is already on the blog."); return; }
    const why = data?.log?.find((l: any) => l.rejected || l.skipped)?.rejected ?? data?.log?.[0]?.skipped;
    setMsg(`Nothing was posted: ${why ?? "no completed TCG sale was found"}. The card name and price must be written in the caption.`);
  };

  return (
    <Card className="not-prose border-dashed border-primary/40">
      <CardContent className="p-5">
        <form onSubmit={submit} className="space-y-3">
          <p className="font-semibold text-foreground">Add a sale from Instagram</p>
          <p className="text-sm text-muted-foreground">Paste the link to Goldin's post. If it can't be read, paste the caption too. Only what the caption says is posted.</p>
          <Input type="url" required placeholder="https://www.instagram.com/p/…" value={url} onChange={(e) => setUrl(e.target.value)} aria-label="Post link" />
          <Textarea placeholder="Caption (optional)" value={caption} onChange={(e) => setCaption(e.target.value)} aria-label="Caption" rows={3} />
          <Button type="submit" disabled={busy}>{busy ? "Checking…" : "Post sale"}</Button>
          {msg && <p className="text-sm text-destructive">{msg}</p>}
        </form>
      </CardContent>
    </Card>
  );
};
export default AddSaleFromLink;

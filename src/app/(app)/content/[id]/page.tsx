import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/ui/page-header";
import { createClient } from "@/lib/supabase/server";
import { can, getAppContext } from "@/lib/session";
import { isAiConfigured } from "@/lib/ai/client";
import { itemTitle, type ContentItem } from "@/lib/content/schema";
import { ContentEditor, type VersionView } from "@/components/content/editor";

export const metadata: Metadata = { title: "Edit content" };

export default async function ContentItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const ctx = (await getAppContext())!;
  const supabase = await createClient();
  const { data: item } = await supabase.from("content_items").select("*").eq("id", id).maybeSingle<ContentItem>();
  if (!item) notFound();
  const [{ data: versions }, { data: req }] = await Promise.all([
    supabase.from("content_item_versions").select("id, version, reason, created_at, data").eq("item_id", id).order("version", { ascending: false }).limit(20),
    item.request_id ? supabase.from("ai_requests").select("id, title, prompt").eq("id", item.request_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const role = ctx.businesses.find((b) => b.id === item.business_id)?.role;
  const title = itemTitle(item);

  return (
    <>
      <PageHeader
        title={title.length > 70 ? title.slice(0, 67) + "…" : title}
        crumbs={[{ label: "Home", href: "/" }, { label: "Content Studio", href: "/content" }, { label: item.kind === "reel" ? "Reel script" : "Post" }]}
      />
      <ContentEditor
        key={item.id}
        item={item}
        versions={(versions ?? []) as VersionView[]}
        canEdit={can(role, "editor")}
        aiConfigured={isAiConfigured()}
        fromRequest={req ? { id: req.id, title: req.title || req.prompt } : null}
      />
    </>
  );
}

import { toError } from "./errors";
import { getMyId, supabase } from "./supabase";
import type { Priority } from "./task";

/** Only the latest posts are loaded. */
const FEED_LIMIT = 100;

export interface Announcement {
  id: string;
  title: string;
  body: string;
  priority: Priority;
  /** Who it is addressed to, such as "Everyone" or a department's name. */
  audience: string;
  authorId: string | null;
  createdAt: string;
  isMine: boolean;
  isUnread: boolean;
  /** Who has read it. Complete only for its author, owners and admins. */
  readerIds: string[];
}

export interface AnnouncementInput {
  title: string;
  body: string;
  priority: Priority;
  eventId: string | null;
  departmentId: string | null;
}

interface DatabaseAnnouncement {
  id: string;
  title: string;
  body: string;
  priority: Priority;
  created_by: string | null;
  created_at: string;
  events: { name: string } | null;
  departments: { name: string } | null;
  announcement_reads: { user_id: string }[];
}

/** Announcements addressed to the current user, newest first. */
export async function getAnnouncements(
  organisationId: string,
): Promise<Announcement[]> {
  const myId = await getMyId();

  const { data, error } = await supabase
    .from("announcements")
    .select(
      "id, title, body, priority, created_by, created_at, events (name), departments (name), announcement_reads (user_id)",
    )
    .eq("organisation_id", organisationId)
    .order("created_at", { ascending: false })
    .limit(FEED_LIMIT);

  if (error) throw toError(error);

  return (data as unknown as DatabaseAnnouncement[]).map((row) => {
    const readerIds = row.announcement_reads.map((read) => read.user_id);
    const isMine = row.created_by === myId;

    return {
      id: row.id,
      title: row.title,
      body: row.body,
      priority: row.priority,
      audience: row.departments?.name ?? row.events?.name ?? "Everyone",
      authorId: row.created_by,
      createdAt: row.created_at,
      isMine,
      isUnread: !isMine && !readerIds.includes(myId),
      readerIds,
    };
  });
}

export async function postAnnouncement(
  organisationId: string,
  input: AnnouncementInput,
): Promise<void> {
  const title = input.title.trim();
  if (!title) throw new Error("Enter a title.");

  const { error } = await supabase.from("announcements").insert({
    organisation_id: organisationId,
    title,
    body: input.body.trim(),
    priority: input.priority,
    event_id: input.eventId,
    department_id: input.departmentId,
  });

  if (error) throw toError(error);
}

export async function markAnnouncementRead(
  announcementId: string,
): Promise<void> {
  const { error } = await supabase
    .from("announcement_reads")
    .upsert(
      { announcement_id: announcementId },
      { onConflict: "announcement_id,user_id", ignoreDuplicates: true },
    );

  if (error) throw toError(error);
}

export async function deleteAnnouncement(
  announcementId: string,
): Promise<void> {
  const { data, error } = await supabase
    .from("announcements")
    .delete()
    .eq("id", announcementId)
    .select("id");

  if (error) throw toError(error);
  // A delete blocked by access rules succeeds without removing anything.
  if (data.length === 0) {
    throw new Error("It no longer exists, or you don't have permission.");
  }
}

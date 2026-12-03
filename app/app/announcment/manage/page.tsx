
import { redirect } from "next/navigation";
import { portalRole } from "@/lib/admin";
import AnnouncementManager from "./announcement-manager";

export const dynamic = "force-dynamic";

export default async function AnnouncementManagePage() {
  const role = await portalRole();

  if (role !== "announcement") {
    redirect("/announcment");
  }

  return <AnnouncementManager />;
}

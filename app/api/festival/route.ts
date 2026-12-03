
import { db, loadFestival, publicData, storeFestival } from "@/lib/festival";
import { stateSchema } from "@/lib/model";
import { isAdmin, portalRole } from "@/lib/admin";

export const dynamic = "force-dynamic";

const reply = (d: unknown, status = 200) =>
  Response.json(d, {
    status,
    headers: { "Cache-Control": "no-store" },
  });

export async function GET(req: Request) {
  try {
    const admin = new URL(req.url).searchParams.get("admin") === "1";
    const role = await portalRole();

    if (admin && role !== "admin" && role !== "announcement") {
      return reply({ error: "Access required" }, 403);
    }

    const s = await loadFestival();

    if (admin && role === "announcement") {
      const events = s.data.events
        .filter(
          (e) =>
            e.announcementStatus === "pending" ||
            e.announcementStatus === "direct"
        )
        .map((e) => ({
          id: e.id,
          name: e.name,
          zone: e.zone,
          resultNumber: e.resultNumber,
          announcementStatus: e.announcementStatus,
          announcementResults: e.announcementResults,
        }));

      return reply({
        revision: s.revision,
        data: { events },
      });
    }

    return reply({
      ...s,
      data: admin ? s.data : publicData(s.data),
    });
  } catch (e) {
    console.error("Read failed", e);
    return reply(
      { error: "Results temporarily unavailable. Please retry." },
      503
    );
  }
}

export async function POST(req: Request) {
  try {
    const role = await portalRole();

    if (role !== "admin" && role !== "announcement") {
      return reply({ error: "Access required" }, 403);
    }

    if (req.headers.get("origin") !== new URL(req.url).origin) {
      return reply({ error: "Invalid request origin" }, 403);
    }

    if (Number(req.headers.get("content-length") || 0) > 1500000) {
      return reply({ error: "Payload too large" }, 413);
    }

    const body = await req.text();

    if (body.length > 1500000) {
      return reply({ error: "Payload too large" }, 413);
    }

    const input = JSON.parse(body);

    // Announcement portal: only Mark Announced is permitted.
    // Never accept client-supplied festival data for this role.
    if (role === "announcement") {
      if (input.action !== "announce" || typeof input.eventId !== "string") {
        return reply(
          { error: "Announcement access allows only Mark Announced." },
          403
        );
      }

      const current = await loadFestival();
      const data = structuredClone(current.data);
      const event = data.events.find((e) => e.id === input.eventId);

      if (!event) {
        return reply({ error: "Event not found" }, 404);
      }

      if (
        event.announcementStatus !== "pending" &&
        event.announcementStatus !== "direct"
      ) {
        return reply(
          { error: "This result is not waiting for announcement." },
          400
        );
      }

      if (!event.announcementResults.length) {
        return reply(
          { error: "No result is waiting in Announcements." },
          400
        );
      }

      event.published = true;
      event.publishedResults = structuredClone(event.announcementResults);
      event.results = structuredClone(event.announcementResults);
      event.announcementStatus = "announced";

      stateSchema.parse(data);

      const revision = await storeFestival(data, current.revision);

      return reply({
        data: { events: data.events.filter((e) => e.id === event.id) },
        revision,
        updatedAt: new Date().toISOString(),
      });
    }

    // Main admin permissions continue below.
    if (!(await isAdmin())) {
      return reply({ error: "Admin access required" }, 403);
    }

    if (!Number.isInteger(input.revision) || input.revision < 0) {
      return reply({ error: "Invalid revision" }, 400);
    }

    const current = await loadFestival();

    if (current.revision !== input.revision) {
      return reply(
        { error: "Another change was saved. Reload before saving again." },
        409
      );
    }

    const data = stateSchema.parse(input.data);

    const removedTeamIds = current.data.teams
      .filter((t) => !data.teams.some((next) => next.id === t.id))
      .map((t) => t.id);

    const removedCategories = Object.keys(current.data.categoryLabels)
      .filter((key) => !data.categoryLabels[key]);

    if (removedTeamIds.length || removedCategories.length) {
      const registrations = await db()
        .prepare("SELECT payload FROM registrations")
        .all<{ payload: string }>();

      const candidates = registrations.results.map(
        (r) => JSON.parse(r.payload) as { teamId?: string; zone?: string }
      );

      if (
        candidates.some((p) => removedTeamIds.includes(p.teamId || ""))
      ) {
        return reply(
          {
            error:
              "A team cannot be deleted while registered candidates still belong to it. Move or delete those registrations first.",
          },
          409
        );
      }

      if (
        removedCategories.some(
          (key) =>
            current.data.events.some((e) => e.zone === key) ||
            candidates.some((p) => p.zone === key)
        )
      ) {
        return reply(
          {
            error:
              "A category cannot be deleted while events or registered candidates still use it. Move them to another category first.",
          },
          409
        );
      }
    }

    const action = input.action;

    if (
      ![
        "save",
        "publish",
        "unpublish",
        "queue",
        "announce",
        "directPublish",
      ].includes(action)
    ) {
      return reply({ error: "Invalid action" }, 400);
    }

    for (const event of data.events) {
      const prev = current.data.events.find((e) => e.id === event.id);

      event.published = prev?.published ?? false;

      event.publishedResults = (prev?.publishedResults ?? []).map((r) => {
        const oldTeam = current.data.teams.find((t) => t.name === r.team);
        const renamed = data.teams.find((t) => t.id === oldTeam?.id);
        return { ...r, team: renamed?.name ?? r.team };
      });

      event.announcementStatus =
        prev?.announcementStatus ?? (prev?.published ? "announced" : "draft");

      event.announcementResults = (prev?.announcementResults ?? []).map(
        (r) => {
          const oldTeam = current.data.teams.find((t) => t.name === r.team);
          const renamed = data.teams.find((t) => t.id === oldTeam?.id);
          return { ...r, team: renamed?.name ?? r.team };
        }
      );

      if (event.id === input.eventId && action === "queue") {
        if (!event.results.length) {
          return reply(
            {
              error:
                "Add at least one result before sending it to Announcements.",
            },
            400
          );
        }

        event.announcementResults = structuredClone(event.results);
        event.announcementStatus = "pending";
      }

      if (event.id === input.eventId && action === "announce") {
        if (!event.announcementResults.length) {
          return reply(
            { error: "No result is waiting in Announcements." },
            400
          );
        }

        event.published = true;
        event.publishedResults = structuredClone(event.announcementResults);
        event.results = structuredClone(event.announcementResults);
        event.announcementStatus = "announced";
      }

      if (event.id === input.eventId && action === "directPublish") {
        if (!event.results.length) {
          return reply(
            { error: "Add at least one result before publishing." },
            400
          );
        }

        if (!event.resultNumber) {
          const highest = data.events.reduce((max, e) => {
            const n = Number.parseInt(e.resultNumber, 10);
            return Number.isFinite(n) ? Math.max(max, n) : max;
          }, 0);

          event.resultNumber = String(highest + 1).padStart(2, "0");
        }

        event.published = true;
        event.publishedResults = structuredClone(event.results);
        event.announcementResults = structuredClone(event.results);
        event.announcementStatus = "direct";
      }

      if (event.id === input.eventId && action === "publish") {
        if (!event.results.length) {
          return reply(
            {
              error:
                "Add at least one result before publishing.",
            },
            400
          );
        }

        event.announcementResults = structuredClone(event.results);
        event.announcementStatus = "pending";
      }

      if (event.id === input.eventId && action === "unpublish") {
        event.published = false;
        event.announcementStatus = "pending";
      }
    }

    if (
      action !== "save" &&
      !data.events.some((e) => e.id === input.eventId)
    ) {
      return reply({ error: "Event not found" }, 404);
    }

    stateSchema.parse(data);

    const revision = await storeFestival(data, input.revision);

    return reply({
      data,
      revision,
      updatedAt: new Date().toISOString(),
    });
  } catch (e) {
    if (e instanceof Error && e.message === "CONFLICT") {
      return reply(
        { error: "Another change was saved. Reload before saving again." },
        409
      );
    }

    if (
      e instanceof SyntaxError ||
      (e as { name?: string }).name === "ZodError"
    ) {
      return reply(
        { error: "Check names, teams, grades and points before saving." },
        400
      );
    }

    console.error("Save failed", e);

    return reply(
      { error: "Could not save. Changes remain on screen; please retry." },
      503
    );
  }
}

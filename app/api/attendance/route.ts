
import { portalRole, validOrigin } from "@/lib/admin";
import { db, loadFestival, storeFestival } from "@/lib/festival";
import { registrationSchema } from "@/lib/registration";

const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });

export async function GET() {
  try {
    const role = await portalRole();

    if (!["admin", "maininvigilator", "invigilator"].includes(role || "")) {
      return reply({ error: "Invigilator access required" }, 403);
    }

    const { data, revision } = await loadFestival();

    if (
      role !== "admin" &&
      (role === "maininvigilator"
        ? !data.settings.mainInvigilatorEnabled
        : !data.settings.invigilatorEnabled)
    ) {
      return reply({ error: "This portal is disabled by Main Admin" }, 403);
    }

    const registrations = await db()
      .prepare("SELECT id, payload FROM registrations ORDER BY chest")
      .all<{ id: string; payload: string }>();

    const attendance = await db()
      .prepare("SELECT event_id, registration_id FROM event_attendance")
      .all<{ event_id: string; registration_id: string }>();

    const attendanceSet = new Set(
      attendance.results.map(
        (item) => `${item.event_id}:${item.registration_id}`
      )
    );

    const candidates = registrations.results.map((item) =>
      registrationSchema.parse(JSON.parse(item.payload))
    );

    const events = data.events.map((event) => ({
      id: event.id,
      name: event.name,
      zone: event.zone,
      category: event.category,
      participationOpen: event.participationOpen,
      candidates: candidates
        .filter((candidate) => candidate.eventIds.includes(event.id))
        .map((candidate) => ({
          id: candidate.id,
          name: candidate.name,
          chest: candidate.chest,
          className: candidate.className,
          team:
            data.teams.find((team) => team.id === candidate.teamId)?.name ||
            "Unknown Team",
          attended: attendanceSet.has(`${event.id}:${candidate.id}`),
        })),
    }));

    return reply({ events, revision });
  } catch {
    return reply(
      { error: "Attendance service unavailable. Check database migrations." },
      503
    );
  }
}

export async function PATCH(req: Request) {
  try {
    if (!validOrigin(req)) {
      return reply({ error: "Invalid request" }, 403);
    }

    const role = await portalRole();

    if (!["admin", "maininvigilator"].includes(role || "")) {
      return reply({ error: "Main Invigilator access required" }, 403);
    }

    const { data, revision } = await loadFestival();

    if (role === "maininvigilator" && !data.settings.mainInvigilatorEnabled) {
      return reply({ error: "Portal disabled" }, 403);
    }

    const body = (await req.json()) as {
      eventId?: string;
      open?: boolean;
      revision?: number;
    };

    if (role !== "admin" && !Number.isInteger(body.revision)) {
      return reply({ error: "Reload the event list" }, 400);
    }

    if (role !== "admin" && body.revision !== revision) {
      return reply({ error: "Data changed. Reload and retry." }, 409);
    }

    const event = data.events.find((e) => e.id === body.eventId);

    if (!event || typeof body.open !== "boolean") {
      return reply({ error: "Invalid event or status" }, 400);
    }

    event.participationOpen = body.open;

    const next = await storeFestival(data, revision);

    return reply({
      ok: true,
      revision: next,
      open: event.participationOpen,
    });
  } catch (error) {
    return reply(
      {
        error:
          (error as Error).message === "CONFLICT"
            ? "Data changed. Reload and retry."
            : "Could not update participation.",
      },
      409
    );
  }
}

export async function POST(req: Request) {
  try {
    if (!validOrigin(req)) {
      return reply({ error: "Invalid request" }, 403);
    }

    if (await portalRole() !== "invigilator") {
      return reply({ error: "Invigilator sign-in required" }, 403);
    }

    const { data } = await loadFestival();

    if (!data.settings.invigilatorEnabled) {
      return reply({ error: "Invigilator portal disabled" }, 403);
    }

    const body = (await req.json()) as {
      eventId?: string;
      chest?: string;
    };

    const event = data.events.find((e) => e.id === body.eventId);

    if (!event || !event.participationOpen) {
      return reply(
        { error: "Participation is closed for this competition" },
        403
      );
    }

    const chest = String(body.chest || "").trim().toUpperCase();

    if (!/^[A-Z][A-Z0-9]{3,15}$/.test(chest)) {
      return reply({ error: "Enter a valid chest number" }, 400);
    }

    const found = await db()
      .prepare("SELECT id, payload FROM registrations WHERE chest = ?")
      .bind(chest)
      .first<{ id: string; payload: string }>();

    if (!found) {
      return reply({ error: "Candidate not found" }, 404);
    }

    const candidate = registrationSchema.parse(JSON.parse(found.payload));

    if (!candidate.eventIds.includes(event.id)) {
      return reply(
        { error: "This candidate is not registered for this competition" },
        403
      );
    }

    const existing = await db()
      .prepare(
        "SELECT id FROM event_attendance WHERE event_id = ? AND registration_id = ?"
      )
      .bind(event.id, candidate.id)
      .first<{ id: string }>();

    if (existing) {
      return reply({
        ok: true,
        alreadyMarked: true,
        message: "Attendance already marked.",
      });
    }

    await db()
      .prepare(
        `INSERT INTO event_attendance
        (id, event_id, registration_id, chest, participant_name, team_id, marked_at, marked_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        crypto.randomUUID(),
        event.id,
        candidate.id,
        candidate.chest,
        candidate.name,
        candidate.teamId,
        new Date().toISOString(),
        "invigilator"
      )
      .run();

    return reply({
      ok: true,
      message: "Attendance marked successfully.",
    });
  } catch {
    return reply(
      { error: "Could not mark attendance. Check database migrations." },
      503
    );
  }
}

export async function DELETE(req: Request) {
  try {
    if (!validOrigin(req)) {
      return reply({ error: "Invalid request" }, 403);
    }

    if (await portalRole() !== "invigilator") {
      return reply({ error: "Invigilator sign-in required" }, 403);
    }

    const { data } = await loadFestival();

    if (!data.settings.invigilatorEnabled) {
      return reply({ error: "Invigilator portal disabled" }, 403);
    }

    const body = (await req.json()) as {
      eventId?: string;
      chest?: string;
    };

    const event = data.events.find((e) => e.id === body.eventId);

    if (!event || !event.participationOpen) {
      return reply(
        { error: "Participation is closed for this competition" },
        403
      );
    }

    const chest = String(body.chest || "").trim().toUpperCase();

    const candidate = await db()
      .prepare("SELECT id FROM registrations WHERE chest = ?")
      .bind(chest)
      .first<{ id: string }>();

    if (!candidate) {
      return reply({ error: "Candidate not found" }, 404);
    }

    const result = await db()
      .prepare(
        "DELETE FROM event_attendance WHERE event_id = ? AND registration_id = ?"
      )
      .bind(event.id, candidate.id)
      .run();

    return reply({
      ok: true,
    
const result = await db()
  .prepare(
    "DELETE FROM event_attendance WHERE event_id = ? AND registration_id = ?"
  )
  .bind(event.id, candidate.id)
  .run();

return reply({
  ok: true,
  removed: Number(result.rowsAffected ?? 0) > 0,
  message: "Attendance undone successfully.",
});

      message: "Attendance undone successfully.",
    });
  } catch {
    return reply(
      { error: "Could not undo attendance. Please retry." },
      503
    );
  }
}

import mongoose from "mongoose";
import { Notebook } from "./notebook.model.js";
import { getIO } from "../../socket/index.js";

const notebookRoom = (notebookId) => `notebook:${notebookId.toString()}`;
const userRoom = (userId) => `user:${userId.toString()}`;

export function registerNotebookSocket(_io, socket) {
    socket.on("notebook:join", async (notebookId, ack) => {
        try {
            if (!mongoose.isValidObjectId(notebookId)) {
                ack?.({ ok: false, error: "Invalid notebook_id" });
                return;
            }

            const isParticipant = await Notebook.exists({
                _id: notebookId,
                participants: socket.user._id,
            });

            if (!isParticipant) {
                ack?.({ ok: false, error: "You don't have access to this notebook" });
                return;
            }

            await socket.join(notebookRoom(notebookId));
            ack?.({ ok: true });
        } catch {
            ack?.({ ok: false, error: "Failed to join notebook room" });
        }
    });

    socket.on("notebook:leave", async (notebookId, ack) => {
        try {
            if (mongoose.isValidObjectId(notebookId)) {
                await socket.leave(notebookRoom(notebookId));
            }
            ack?.({ ok: true });
        } catch {
            ack?.({ ok: false, error: "Failed to leave notebook room" });
        }
    });
}

export function emitNotebookUpdated({
    action,
    notebookId,
    participantIds = [],
    notebook,
    actorId,
}) {
    const io = getIO();
    if (!io) return;

    const targetRooms = [
        notebookRoom(notebookId),
        ...participantIds.map(userRoom),
    ];

    let emitter = io;
    for (const room of targetRooms) {
        emitter = emitter.to(room);
    }

    emitter.emit("notebook:updated", {
        action,
        notebookId: notebookId.toString(),
        notebook,
        actorId: actorId ? actorId.toString() : null,
    });
}

export function emitNotebookUserLeft({
    notebookId,
    userId,
    deleted = false,
}) {
    const io = getIO();
    if (!io) return;

    const roomForUser = userRoom(userId);
    const roomForNotebook = notebookRoom(notebookId);

    io.in(roomForUser).socketsLeave(roomForNotebook);

    io.to(roomForUser).emit("notebook:removed", {
        action: deleted ? "notebook_deleted" : "participant_left",
        notebookId: notebookId.toString(),
        actorId: userId.toString(),
    });
}

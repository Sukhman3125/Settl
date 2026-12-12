import { asyncHandler } from "../../utils/asyncHandler.js";
import { ApiResponse } from "../../utils/ApiResponse.js";
import * as notebookService from "./notebook.service.js";
import {
    emitNotebookUpdated,
    emitNotebookUserLeft,
} from "./notebook.socket.js";

const create = asyncHandler(async (req, res) => {
    const user_id = req.user._id;
    const { notebookName } = req.body;
    const notebook = await notebookService.create(user_id, notebookName);
    return res
        .status(201)
        .json(
            new ApiResponse(
                201,
                notebook,
                "Notebook created successfully"
            )
        );
});

const rename = asyncHandler(async (req, res) => {
    const actorId = req.user._id;
    const notebook = req.notebook;
    const { notebookName } = req.body;

    const updatedNotebook = await notebookService.rename(notebook, notebookName);

    emitNotebookUpdated({
        action: "notebook_renamed",
        notebookId: notebook._id,
        participantIds: notebook.participants,
        notebook: updatedNotebook,
        actorId,
    });

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                updatedNotebook,
                "Notebook renamed successfully"
            )
        );
});

const add_participant = asyncHandler(async (req, res) => {
    const actorId = req.user._id;
    const notebook = req.notebook;
    const { newUsername } = req.body;

    const updatedNotebook = await notebookService.add_participant({ notebook, newUsername });

    emitNotebookUpdated({
        action: "participant_added",
        notebookId: notebook._id,
        participantIds: notebook.participants,
        notebook: updatedNotebook,
        actorId,
    });

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                null,
                "User successfully added to the notebook"
            )
        );
});

const leave = asyncHandler(async (req, res) => {
    const user_id = req.user._id;
    const notebook = req.notebook;
    const result = await notebookService.leave(user_id, notebook);

    emitNotebookUserLeft({
        notebookId: notebook._id,
        userId: user_id,
        deleted: result.deleted,
    });

    if (!result.deleted) {
        emitNotebookUpdated({
            action: "participant_left",
            notebookId: notebook._id,
            participantIds: result.participantIds,
            notebook: result.notebook,
            actorId: user_id,
        });
    }

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                null,
                "Successfully left the notebook"
            )
        );
});

const my_notebooks = asyncHandler(async (req, res) => {
    const user_id = req.user._id;
    const page = Number(req.query?.page) || 1;
    const notebooks = await notebookService.my_notebooks(user_id, page);
    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                notebooks,
                "Successfully fetched the notebooks"
            )
        );
});

const add_transaction = asyncHandler(async (req, res) => {
    const addedBy = req.user._id;
    const notebook = req.notebook;
    const { paidBy, participants, amount, description, tags } = req.body;

    const settlements = await notebookService.add_transaction(
        { addedBy, notebook, paidBy, participants, amount, description, tags }
    );

    emitNotebookUpdated({
        action: "transaction_added",
        notebookId: notebook._id,
        participantIds: notebook.participants,
        notebook: settlements,
        actorId: addedBy,
    });

    return res
        .status(201)
        .json(
            new ApiResponse(
                201,
                settlements,
                "Successfully added the transaction"
            )
        );
});

const remove_transaction = asyncHandler(async (req, res) => {
    const notebook = req.notebook;
    const user_id = req.user._id;
    const { transaction_id } = req.params;

    const settlements = await notebookService.remove_transaction({ notebook, user_id, transaction_id });

    emitNotebookUpdated({
        action: "transaction_removed",
        notebookId: notebook._id,
        participantIds: notebook.participants,
        notebook: settlements,
        actorId: user_id,
    });

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                settlements,
                "Successfully deleted the transaction"
            )
        );
});

const add_settlement = asyncHandler(async (req, res) => {
    const addedBy = req.user._id;
    const notebook = req.notebook;
    const { from, to, amount } = req.body;

    const settlements = await notebookService.add_transaction(
        { addedBy, notebook, paidBy: from, participants: [to], amount, isSettlement: true }
    );

    emitNotebookUpdated({
        action: "transaction_added",
        notebookId: notebook._id,
        participantIds: notebook.participants,
        notebook: settlements,
        actorId: addedBy,
    });

    return res
        .status(201)
        .json(
            new ApiResponse(
                201,
                settlements,
                "Successfully added the settlement"
            )
        );
});

const get = asyncHandler(async (req, res) => {
    const notebook = await notebookService.convertIdsToUsernames(req.notebook);
    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                notebook,
                "Successfully fetched the notebook"
            )
        );
});

export {
    create,
    rename,
    add_participant,
    leave,
    my_notebooks,
    add_transaction,
    remove_transaction,
    add_settlement,
    get
}
import { asyncHandler } from "../../utils/asyncHandler.js";
import { ApiResponse } from "../../utils/ApiResponse.js";
import * as transactionService from "./transaction.service.js";
import { emitNotebookUpdated } from "../notebook/notebook.socket.js";

const emitAndRespond = (res, { actorId, notebook, updatedNotebook, message }) => {
    emitNotebookUpdated({
        action: "transaction_updated",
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
                message
            )
        );
};

const add_tag = asyncHandler(async (req, res) => {
    const updatedNotebook = await transactionService.add_tag({
        notebook: req.notebook,
        transaction: req.transaction,
        tag: req.body.tag,
    });

    return emitAndRespond(res, {
        actorId: req.user._id,
        notebook: req.notebook,
        updatedNotebook,
        message: "Tag added successfully",
    });
});

const remove_tag = asyncHandler(async (req, res) => {
    const updatedNotebook = await transactionService.remove_tag({
        notebook: req.notebook,
        transaction: req.transaction,
        tag: req.body.tag,
    });

    return emitAndRespond(res, {
        actorId: req.user._id,
        notebook: req.notebook,
        updatedNotebook,
        message: "Tag removed successfully",
    });
});

const change_amount = asyncHandler(async (req, res) => {
    const updatedNotebook = await transactionService.change_amount({
        notebook: req.notebook,
        transaction: req.transaction,
        amount: req.body.amount,
    });

    return emitAndRespond(res, {
        actorId: req.user._id,
        notebook: req.notebook,
        updatedNotebook,
        message: "Transaction amount updated successfully",
    });
});

const change_description = asyncHandler(async (req, res) => {
    const updatedNotebook = await transactionService.change_description({
        notebook: req.notebook,
        transaction: req.transaction,
        description: req.body.description,
    });

    return emitAndRespond(res, {
        actorId: req.user._id,
        notebook: req.notebook,
        updatedNotebook,
        message: "Transaction description updated successfully",
    });
});

export {
    add_tag,
    remove_tag,
    change_amount,
    change_description
};

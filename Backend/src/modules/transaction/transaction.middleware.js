import { ApiError } from "../../utils/ApiError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { verifyParticipation } from "../notebook/notebook.middleware.js";

const checkTransactionModification = asyncHandler(async (req, res, next) => {
    const user_id = req.user?._id;
    if (!user_id)
        throw new ApiError(401, "Unauthorized request");

    const { transaction_id } = req.params;
    if (!transaction_id)
        throw new ApiError(400, "Please provide the transaction_id");

    const notebook = req.notebook;
    const transaction = notebook?.transactions?.find(
        tx => tx._id.equals(transaction_id)
    );

    if (!transaction)
        throw new ApiError(404, "Transaction not found");

    if (transaction.isSettlement)
        throw new ApiError(400, "Settlements cannot be modified");

    const addedBy = transaction.addedBy;
    const isOwnerStillParticipant = notebook.participants.some(
        participant => participant.equals(addedBy)
    );

    if (isOwnerStillParticipant && !addedBy.equals(user_id))
        throw new ApiError(403, "You are not authorized to modify this transaction");

    req.transaction = transaction;

    next();
});

export const verifyTransactionModification = (
    select = "_id name participants transactions settlements"
) => {
    const fields = new Set(select.split(/\s+/).filter(Boolean));
    fields.add("participants");
    fields.add("transactions");

    return [
        verifyParticipation([...fields].join(" ")),
        checkTransactionModification,
    ];
};

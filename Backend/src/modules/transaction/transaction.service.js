import { ApiError } from "../../utils/ApiError.js";
import * as constants from "../../config/constants.js";
import {
    convertIdsToUsernames,
    updateSettlements,
} from "../notebook/notebook.service.js";

const add_tag = async ({ notebook, transaction, tag }) => {
    const tags = transaction.tags ?? [];

    if (tags.includes(tag))
        throw new ApiError(409, "Tag already exists on this transaction");

    if (tags.length >= constants.MAX_TAGS_PER_TRANSACTION)
        throw new ApiError(400, `Cannot exceed ${constants.MAX_TAGS_PER_TRANSACTION} tags per transaction`);

    transaction.tags.push(tag);
    await transaction.save();

    return await convertIdsToUsernames(notebook);
};

const remove_tag = async ({ notebook, transaction, tag }) => {
    const tags = transaction.tags ?? [];

    if (!tags.includes(tag))
        throw new ApiError(404, "Tag not found on this transaction");

    transaction.tags.pull(tag);
    await transaction.save();

    return await convertIdsToUsernames(notebook);
};

const change_amount = async ({ notebook, transaction, amount }) => {
    transaction.amount = amount;
    await transaction.save();

    await updateSettlements(notebook);
    return await convertIdsToUsernames(notebook);
};

const change_description = async ({ notebook, transaction, description }) => {
    transaction.description = description;
    await transaction.save();

    return await convertIdsToUsernames(notebook);
};

export {
    add_tag,
    remove_tag,
    change_amount,
    change_description
};

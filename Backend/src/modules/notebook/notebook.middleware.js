import { ApiError } from "../../utils/ApiError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { Notebook } from "./notebook.model.js";

const TRANSACTION_POPULATE_OPTIONS = {
    path: "transactions",
    select: "-__v",
    options: { sort: { createdAt: 1 } }
};

export const verifyParticipation = (select = "_id") =>
    asyncHandler(async (req, res, next) => {
        const user_id = req.user?._id;
        if (!user_id)
            throw new ApiError(401, "Unauthorized request");
        const notebook_id =
            req.params?.notebook_id ||
            req.body?.notebook_id;
        if (!notebook_id)
            throw new ApiError(400, "Please provide the notebook_id");

        const fields = select.split(/\s+/).filter(Boolean);
        let query = Notebook.findOne({
            _id: notebook_id,
            participants: user_id
        }).select(select);

        if (fields.includes("transactions")) {
            query = query.populate(TRANSACTION_POPULATE_OPTIONS);
        }

        const notebook = await query;

        if (!notebook)
            throw new ApiError(403, "You don't have access to this notebook");

        req.notebook = notebook;

        next();
    });
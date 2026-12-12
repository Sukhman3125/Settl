import { Router } from "express";
import * as notebookController from "./notebook.controller.js";
import rateLimiter from "../../middlewares/rateLimiter.middleware.js";
import * as rates from "../../config/rates.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { verifyJWT } from "../auth/auth.middleware.js";
import * as validators from "./notebook.validator.js";
import { verifyParticipation } from "./notebook.middleware.js";

const router = Router();

router.post(
    "/create", 
    verifyJWT,
    rateLimiter(rates.STRICT_RATE),
    validators.create,
    validate,
    notebookController.create
);

router.patch(
    "/:notebook_id/rename",
    verifyJWT,
    rateLimiter(rates.DEFAULT_RATE),
    validators.rename,
    validate,
    verifyParticipation("_id name participants transactions settlements"),
    notebookController.rename
);

router.post(
    "/:notebook_id/add-participant",
    verifyJWT,
    rateLimiter(rates.DEFAULT_RATE),
    validators.add_participant,
    validate,
    verifyParticipation("_id name participants transactions settlements"),
    notebookController.add_participant
);

router.post(
    "/:notebook_id/leave",
    verifyJWT,
    rateLimiter(rates.STRICT_RATE),
    validators.leave,
    validate,
    verifyParticipation("_id name participants transactions settlements"),
    notebookController.leave
)

router.get(
    "/my-notebooks",
    verifyJWT,
    rateLimiter(rates.DEFAULT_RATE),
    validators.my_notebooks,
    validate,
    notebookController.my_notebooks
);

router.post(
    "/:notebook_id/add-transaction",
    verifyJWT,
    rateLimiter(rates.LENIENT_RATE),
    validators.add_transaction,
    validate,
    verifyParticipation("_id name participants transactions"),
    notebookController.add_transaction
);

router.post(
    "/:notebook_id/remove-transaction/:transaction_id",
    verifyJWT,
    rateLimiter(rates.LENIENT_RATE),
    validators.remove_transaction,
    validate,
    verifyParticipation("_id name participants transactions"),
    notebookController.remove_transaction
);

router.post(
    "/:notebook_id/add-settlement",
    verifyJWT,
    rateLimiter(rates.LENIENT_RATE),
    validators.add_settlement,
    validate,
    verifyParticipation("_id name participants transactions"),
    notebookController.add_settlement
);

router.get(
    "/:notebook_id",
    verifyJWT,
    rateLimiter(rates.DEFAULT_RATE),
    validators.get,
    validate,
    verifyParticipation("_id name participants transactions settlements"),
    notebookController.get
);

export default router;
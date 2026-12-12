import { Router } from "express";
import rateLimiter from "../../middlewares/rateLimiter.middleware.js";
import * as rates from "../../config/rates.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { verifyJWT } from "../auth/auth.middleware.js";
import * as transactionController from "./transaction.controller.js";
import * as validators from "./transaction.validator.js";
import { verifyTransactionModification } from "./transaction.middleware.js";

const router = Router();

router.post(
    "/:notebook_id/:transaction_id/add-tag",
    verifyJWT,
    rateLimiter(rates.LENIENT_RATE),
    validators.add_tag,
    validate,
    verifyTransactionModification("_id name participants transactions settlements"),
    transactionController.add_tag
);

router.post(
    "/:notebook_id/:transaction_id/remove-tag",
    verifyJWT,
    rateLimiter(rates.LENIENT_RATE),
    validators.remove_tag,
    validate,
    verifyTransactionModification("_id name participants transactions settlements"),
    transactionController.remove_tag
);

router.patch(
    "/:notebook_id/:transaction_id/change-amount",
    verifyJWT,
    rateLimiter(rates.LENIENT_RATE),
    validators.change_amount,
    validate,
    verifyTransactionModification("_id name participants transactions"),
    transactionController.change_amount
);

router.patch(
    "/:notebook_id/:transaction_id/change-description",
    verifyJWT,
    rateLimiter(rates.LENIENT_RATE),
    validators.change_description,
    validate,
    verifyTransactionModification("_id name participants transactions settlements"),
    transactionController.change_description
);

export default router;

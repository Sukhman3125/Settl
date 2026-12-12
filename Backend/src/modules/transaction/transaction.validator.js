import { body, param } from "express-validator";
import * as constants from "../../config/constants.js";

const mongo_id = (prop_name, type = param) => type(prop_name)
    .isMongoId()
    .withMessage(`Invalid ${prop_name}`);

const tagBody = body("tag")
    .isString().withMessage("Tag must be a string").bail()
    .trim()
    .toLowerCase()
    .notEmpty().withMessage("Tag cannot be empty").bail()
    .isLength({ max: constants.TAG_MAX_LEN })
    .withMessage(`Tag cannot exceed ${constants.TAG_MAX_LEN} characters`);

export const add_tag = [
    mongo_id("notebook_id"),
    mongo_id("transaction_id"),
    tagBody
];

export const remove_tag = [
    mongo_id("notebook_id"),
    mongo_id("transaction_id"),
    tagBody
];

export const change_amount = [
    mongo_id("notebook_id"),
    mongo_id("transaction_id"),
    body("amount")
        .isFloat({ min: 0.01 })
        .withMessage("Amount must be at least 0.01")
        .toFloat()
];

export const change_description = [
    mongo_id("notebook_id"),
    mongo_id("transaction_id"),
    body("description")
        .isString().withMessage("Description must be a string").bail()
        .trim()
        .isLength({ max: constants.DESC_MAX_LEN })
        .withMessage(`Description cannot exceed ${constants.DESC_MAX_LEN} characters`)
];

import { body, param, query } from "express-validator";
import * as constants from "../../config/constants.js"

const mongo_id = (prop_name, type = param) => type(prop_name)
    .isMongoId()
    .withMessage(`Invalid ${prop_name}`);

const user = (prop_name) =>
    body(prop_name)
        .isString().withMessage(`${prop_name} must be a string`).bail()
        .trim()
        .toLowerCase()
        .notEmpty().withMessage(`${prop_name} is required`).bail()
        .isLength({ min: 3, max: 20 }).withMessage(`${prop_name} must be between 3 and 20 characters`)
        .matches(/^[a-zA-Z0-9_-]+$/).withMessage(`${prop_name} can only contain letters, numbers, underscores and hyphens`);

const notebookName = (prop_name = "notebookName") =>
    body(prop_name)
        .isString().withMessage("Notebook name must be a string").bail()
        .trim().notEmpty()
        .withMessage("Notebook name is required").bail()
        .isLength({ min: 3, max: 20 })
        .withMessage("Notebook name must be between 3 and 20 characters").bail()
        .matches(/^[a-zA-Z0-9 ]+$/).withMessage("Notebook name can only contain letters, numbers, and spaces");

export const create = [
    notebookName()
];

export const rename = [
    mongo_id("notebook_id"),
    notebookName()
];

export const add_participant = [
    mongo_id("notebook_id"),
    user("newUsername")
];

export const leave = [
    mongo_id("notebook_id")
];

export const my_notebooks = [
    query("page")
        .optional()
        .isInt({ min: 1 }).withMessage("Page must be a positive integer")
        .toInt()
];

export const add_transaction = [
    mongo_id("notebook_id"),
    user("paidBy"),

    body("participants")
        .isArray({ min: 1 })
        .withMessage("Participants must be a non-empty array")
        .bail()
        .custom((participants, { req }) => {
            const normalized = participants.map(p =>
                typeof p === "string" ? p.trim().toLowerCase() : p
            );

            req.body.participants = normalized;

            if (new Set(normalized).size !== normalized.length)
                throw new Error("Participants cannot contain duplicates");

            return true;
        }),

    user("participants.*"),

    body("amount")
        .isFloat({ gt: 0 })
        .withMessage("Amount must be a positive number")
        .toFloat(),

    body("description")
        .optional()
        .isString()
        .withMessage("Description must be a string")
        .bail()
        .trim()
        .isLength({ max: constants.DESC_MAX_LEN })
        .withMessage(`Description cannot exceed ${constants.DESC_MAX_LEN} characters`),

    body("tags")
        .optional()
        .isArray({ max: constants.MAX_TAGS_PER_TRANSACTION })
        .withMessage(`Cannot exceed ${constants.MAX_TAGS_PER_TRANSACTION} tags per transaction`)
        .bail()
        .custom((tags, { req }) => {
            if (!tags.every(tag => typeof tag === "string")) {
                throw new Error("Each tag must be a string");
            }

            const normalized = tags.map(tag => tag.trim().toLowerCase());

            if (normalized.some(tag => tag.length === 0)) {
                throw new Error("Tags cannot be empty");
            }

            if (normalized.some(tag => tag.length > constants.TAG_MAX_LEN)) {
                throw new Error(`Each tag cannot exceed ${constants.TAG_MAX_LEN} characters`);
            }

            if (new Set(normalized).size !== normalized.length) {
                throw new Error("Tags cannot contain duplicates");
            }

            req.body.tags = normalized;
            return true;
        })
];

export const remove_transaction = [
    mongo_id("notebook_id"),
    mongo_id("transaction_id")
];

export const add_settlement = [
    mongo_id("notebook_id"),
    user("from"),
    user("to").custom((to, { req }) => {
        const from = typeof req.body?.from === "string"
            ? req.body.from.trim().toLowerCase()
            : req.body?.from;
        if (to === from)
            throw new Error("Sender and recipient cannot be the same user");
        return true;
    }),
    body("amount")
        .isFloat({ gt: 0 })
        .withMessage("Amount must be a positive number")
        .toFloat()
];

export const get = [
    mongo_id("notebook_id")
];
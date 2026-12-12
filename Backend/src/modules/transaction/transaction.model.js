import mongoose, { Schema } from "mongoose";
import * as constants from "../../config/constants.js";

const transactionSchema = new Schema(
    {
        notebook_id: {
            type: Schema.Types.ObjectId,
            ref: "Notebook",
            required: true,
            index: true,
        },
        addedBy: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        paidBy: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        participants: [{
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        }],

        amount: {
            type: Number,
            required: true,
            min: 0.01,
        },

        description: {
            type: String,
            trim: true,
            maxlength: constants.DESC_MAX_LEN,
            default: ""
        },

        isSettlement: {
            type: Boolean,
            default: false
        },

        tags: {
            type: [{
                type: String,
                trim: true,
                lowercase: true,
                maxlength: constants.TAG_MAX_LEN,
            }],
            default: [],
            validate: {
                validator: function (value) {
                    return Array.isArray(value) && value.length <= constants.MAX_TAGS_PER_TRANSACTION;
                },
                message: `Cannot exceed ${constants.MAX_TAGS_PER_TRANSACTION} tags per transaction`,
            },
        }
    },
    {
        timestamps: true,
    }
);

transactionSchema.index({ notebook_id: 1, createdAt: 1 });

export const Transaction = mongoose.model("Transaction", transactionSchema);

import mongoose, { Schema } from "mongoose";

const settlementSchema = new Schema(
    {
        to: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        amount: {
            type: Number,
            required: true
        }
    },
    { _id: false }
);


const notebookSchema = new Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            validate: {
                validator: function (value) {
                    return /^[a-zA-Z0-9 ]+$/.test(value);
                },
                message: "Notebook can only contain letters, numbers, and spaces",
            },
        },
        participants: [{
            type: Schema.Types.ObjectId,
            ref: "User"
        }],
        transactions: [{
            type: Schema.Types.ObjectId,
            ref: "Transaction"
        }],
        settlements: {
            type: Map,
            of: [settlementSchema],
            default: () => new Map()
        }
    },
    {
        timestamps: true
    }
);

notebookSchema.index({ participants: 1 });

export const Notebook = mongoose.model("Notebook", notebookSchema);
import { ApiError } from "../../utils/ApiError.js";
import { Notebook } from "./notebook.model.js";
import { Transaction } from "../transaction/transaction.model.js";
import * as constants from "../../config/constants.js";
import { minimiseExpenses } from "../expenseMinimiser/expenseMinimiser.js";
import { User } from "../user/user.model.js";

const create = async (user_id, notebookName) => {
    const notebook = await Notebook.create({
        name: notebookName,
        participants: [user_id],
        transactions: []
    });

    if (!notebook)
        throw new ApiError(
            500,
            "Failed to create notebook"
        );

    return notebook;
};

const rename = async (notebook, notebookName) => {
    notebook.name = notebookName;
    await notebook.save();
    return await convertIdsToUsernames(notebook);
};

const add_participant = async ({ notebook, newUsername }) => {
    const newUser = await User.findOne({ username: newUsername });
    if (!newUser)
        throw new ApiError(404, `User with username: ${newUsername} not found`);

    if (notebook.participants.some(id => id.equals(newUser._id)))
        throw new ApiError(409, "User is already a participant");

    notebook.participants.push(newUser._id);
    await notebook.save();
    return await convertIdsToUsernames(notebook);
};

const leave = async (user_id, notebook) => {
    if (notebook.participants.length === 1) {
        await Transaction.deleteMany({ notebook_id: notebook._id });
        await Notebook.findByIdAndDelete(notebook._id);
        return { deleted: true, participantIds: [], notebook: null };
    }

    notebook.participants.pull(user_id);
    await notebook.save();

    return {
        deleted: false,
        participantIds: notebook.participants,
        notebook: await convertIdsToUsernames(notebook),
    };
};

const my_notebooks = async (user_id, page) => {
    const limit = constants.NOTEBOOKS_IN_A_PAGE;
    const skip = (page - 1) * limit;

    const notebooks = await Notebook.find({
        participants: user_id
    })
        .select("name participants createdAt")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit);

    return notebooks;
};

const add_transaction = async ({ addedBy, notebook, paidBy, participants, amount, description, isSettlement, tags }) => {
    const usernames = [...new Set([paidBy, ...participants])];

    const users = await User.find({
        username: { $in: usernames }
    }).select("_id username");

    const userMap = new Map(
        users.map(user => [user.username, user._id])
    );

    if (users.length !== usernames.length) {
        throw new ApiError(400, "One or more users do not exist");
    }

    const notebookParticipantIds = new Set(
        notebook.participants.map(id => id.toString())
    );

    const allUserIds = usernames.map(
        username => userMap.get(username).toString()
    );

    const allAreParticipants = allUserIds.every(
        id => notebookParticipantIds.has(id)
    );

    if (!allAreParticipants) {
        throw new ApiError(400, "All transaction users must belong to the notebook");
    }

    const paidById = userMap.get(paidBy);
    const participantIds = participants.map(
        username => userMap.get(username)
    );

    const newTransaction = await Transaction.create({
        notebook_id: notebook._id,
        addedBy,
        paidBy: paidById,
        participants: participantIds,
        amount,
        description: description ?? "",
        isSettlement: isSettlement ?? false,
        tags: tags ?? []
    });

    notebook.transactions.push(newTransaction);

    await updateSettlements(notebook);
    return await convertIdsToUsernames(notebook);
};

const remove_transaction = async ({ notebook, user_id, transaction_id }) => {
    const transaction = notebook.transactions.find(
        tx => tx._id.equals(transaction_id)
    );

    if (!transaction) {
        throw new ApiError(404, "Transaction not found");
    }

    const addedBy = transaction.addedBy;

    const isOwnerStillParticipant = notebook.participants.some(
        participant => participant.equals(addedBy)
    );

    if (isOwnerStillParticipant && !addedBy.equals(user_id)) {
        throw new ApiError(
            403,
            "You are not authorized to remove this transaction"
        );
    }

    notebook.transactions.pull(transaction._id);
    await updateSettlements(notebook);
    await Transaction.deleteOne({ _id: transaction._id });

    return await convertIdsToUsernames(notebook);
};

const updateSettlements = async (notebook) => {
    notebook.settlements = minimiseExpenses(notebook.transactions);
    await notebook.save();
};

const convertIdsToUsernames = async (notebook) => {
    const notebookData = notebook.toObject();

    const settlements = notebookData.settlements ?? new Map();

    const userIds = new Set();

    notebookData.participants?.forEach(id => userIds.add(id.toString()));

    notebookData.transactions?.forEach(transaction => {
        userIds.add(transaction.addedBy.toString());
        userIds.add(transaction.paidBy.toString());

        transaction.participants.forEach(id => {
            userIds.add(id.toString());
        });
    });

    for (const [debtor, payments] of settlements.entries()) {
        userIds.add(debtor.toString());

        payments.forEach(payment => {
            userIds.add(payment.to.toString());
        });
    }

    const users = await User.find({
        _id: { $in: [...userIds] }
    })
        .select("_id username")
        .lean();

    const usernameMap = new Map(
        users.map(user => [user._id.toString(), user.username])
    );

    const getUsername = id => usernameMap.get(id.toString()) ?? id.toString();

    notebookData.participants = notebookData.participants?.map(getUsername);

    notebookData.transactions = notebookData.transactions?.map(({ __v, ...transaction }) => ({
        ...transaction,
        addedBy: getUsername(transaction.addedBy),
        paidBy: getUsername(transaction.paidBy),
        participants: transaction.participants.map(getUsername)
    }));

    notebookData.settlements = Object.fromEntries(
        [...settlements.entries()].map(([debtor, payments]) => [
            getUsername(debtor),
            payments.map(payment => ({
                ...(payment.toObject ? payment.toObject() : payment),
                to: getUsername(payment.to)
            }))
        ])
    );

    return notebookData;
};

export {
    create,
    rename,
    add_participant,
    leave,
    my_notebooks,
    add_transaction,
    remove_transaction,
    updateSettlements,
    convertIdsToUsernames
};
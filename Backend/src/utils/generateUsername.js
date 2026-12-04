import { User } from "../modules/user/user.model.js";

export const generateUniqueUsername = async (name, email) => {
    let baseUsername = (
        name || email.split("@")[0]
    )
        .toLowerCase()
        .replace(/\s+/g, "")
        .replace(/[^a-z0-9_]/g, "");

    if (!baseUsername) {
        baseUsername = "user";
    } else if (baseUsername.length < 3) {
        baseUsername = baseUsername.padEnd(3, "0");
    }

    let username = baseUsername.slice(0, 20);
    const prefix = baseUsername.slice(0, 16);

    while (await User.findOne({ username })) {
        username = `${prefix}${Math.floor(
            1000 + Math.random() * 9000
        )}`;
    }

    return username;
};
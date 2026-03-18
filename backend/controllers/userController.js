import { User } from "../models/user.js";

// 👉 Create User
export const createUser = async (req, res) => {
    try {
        const { name, email } = req.body;

        if (!name || !email) {
            return res.status(400).json({ message: "All fields are required" });
        }

        const user = await User.create({ name, email });

        res.status(201).json({
            message: "User created successfully",
            user
        });

    } catch (error) {

        // // Duplicate email error
        // if (error.code === 11000) {
        //     return res.status(400).json({ message: "Email already exists" });
        // }

        // res.status(500).json({
        //     message: "Server error",
        //     error: error.message
        // });
        console.log("Create user error",error.message);
    }
};
import mongoose from "mongoose"

export const ConnectDB = async() =>{
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log("Mongo DB connected");
    } catch (error) {
        console.log('Mongodb Error',error.message);
        process.exit(1);
    }
}
// export default ConnectDB;
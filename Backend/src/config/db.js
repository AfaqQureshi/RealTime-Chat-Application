import mongoose from "mongoose"
async function conndb() {
    try {
        await mongoose.connect(process.env.MONGODB_URI)
        console.log("DB connected :)")
    } catch (error) {
        console.log(error)
    }
}
export default conndb;
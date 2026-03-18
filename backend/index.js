import express from 'express';
import { ConnectDB } from './lib/db.js';
import { configDotenv } from 'dotenv';
import userRoute from './routes/userRoute.js';
import cors from 'cors';
configDotenv();

const app = express();
app.use(cors(
    {
        origin:'*',
        credentials:"true",
        method:["PUT,GET,POST,DELETE"],
    }
));

app.use(express.json());
ConnectDB();

app.get('/',(req,res)=>{
    res.send('Hi Backend is running');
});
app.use('/api',userRoute);

app.listen(3000,()=>{
    console.log("Server is running in 3000");
})
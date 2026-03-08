const mongoose = require('mongoose');

const videoSchema =new mongoose.Schema({
    title:{
        type:String,
        required:true,
    },
    owner:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"User",
        required:true,
    },
    description:{
        type:String,
        required:true,
    },
    thumbnail:{
        type:String,
    },
    video:{
        type:String,
    },
    status: {
        type: String,
        enum: ['processing', 'ready', 'failed'],
        default: 'processing',
    },
    duration: {
        type: Number,
    },
    views:{
        type:Number,
        default:0,
    },  
    tags: [{ type: String }],
    category: { type: String },

    // likes:{
    //     type:Number,
    //     default:0,
    // },
    // dislikes:{
    //     type:Number,
    //     default:0,
    // },
    // comments:{
    //     type:Number,
    //     default:0,
    // },
})
module.exports=mongoose.model("Video",videoSchema)
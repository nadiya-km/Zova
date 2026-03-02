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
        required:true,
    },
    video:{
        type:String,
        required:true,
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
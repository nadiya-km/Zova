const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
	{
		name: {
			type: String,
			required: true,
		},
        dp: {
            type: String,
        },
		banner: {
			type: String,
		},
		email: {
			type: String,
			required: true,
			unique: true,
			trim: true,
			lowercase: true,
		},
		googleId: {
			type: String,
			required: true, 
            unique: true,
		},

	},
	{ timestamps: true }
);
module.exports = mongoose.model('User', userSchema);

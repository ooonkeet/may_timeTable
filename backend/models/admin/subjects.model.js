import mongoose from 'mongoose';

const subjectSchema = new mongoose.Schema({
    stream:{type:mongoose.Schema.Types.ObjectId,ref:"Stream",required:true},
    year:{type:Number, required:true},
    semester:{type:Number, required:true},
    code:{
        type:String,
        required:true,
        unique:true,
        match: [/^[a-zA-Z0-9]{5}$/, 'Subject code must be exactly 5 alphanumeric characters.']
    },
    name:{type:String,required:true},
    type:{type:String, required:true,
        validate:{
            validator: function(value){
                return ['theory', 'practical', 'lab', 'both'].includes(value.toLowerCase());
            },
            message: props => `${props.value} is not a valid type. Allowed: theory, practical, or both.`
        },
        set: v=>v.toLowerCase()
    },
    theoryCredits:{type:Number,default:0},
    practicalCredits:{type:Number,default:0},
    theoryClassesPerWeek:{type:Number,default:0},
    practicalClassesPerWeek:{type:Number,default:0}
},
{timestamps:true})

const Subject = mongoose.model('Subject',subjectSchema);
export default Subject;
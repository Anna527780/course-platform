const {DirectMessage,User,SupportMessage,Course,Enrollment,Notification}=require("../models");
const {Op}=require("sequelize");
const attrs=["id","nickname","email","avatar","role"];
const pair=(a,b)=>({[Op.or]:[{senderId:a,recipientId:b},{senderId:b,recipientId:a}]});
const visible=(m,id)=>({...m.toJSON(),reactions:(m.reactions||[]).map(r=>({...r,mine:Number(r.userId)===Number(id)}))});
const wrap=fn=>async(req,res)=>{try{const id=Number(req.user.id),other=Number(req.params.personId);const person=await User.findByPk(other,{attributes:attrs});if(!person||id===other||!["user","teacher","admin"].includes(req.user.role)||!["user","teacher","admin"].includes(person.role)||!(req.user.role==="teacher"||person.role==="teacher"))return res.status(403).json({message:"Диалог недоступен"});await fn(req,res,id,other,person);}catch(e){console.error(e);res.status(500).json({message:"Ошибка личной переписки"});}};
exports.read=wrap(async(req,res,id,other,person)=>{
 await DirectMessage.update({isRead:true},{where:{senderId:other,recipientId:id,isRead:false}});
 let courseMessages=[];
 if(req.user.role==="user"&&person.role==="teacher"){
  const courses=await Course.findAll({where:{createdById:other},attributes:["id"]});
  const ids=courses.map(c=>c.id);
  const enrollments=ids.length?await Enrollment.findAll({where:{userId:id,courseId:{[Op.in]:ids},status:["active","completed"]},attributes:["courseId"]}):[];
  const enrolledIds=enrollments.map(e=>e.courseId);
  if(enrolledIds.length){courseMessages=await SupportMessage.findAll({where:{userId:id,courseId:{[Op.in]:enrolledIds}},order:[["createdAt","ASC"],["id","ASC"]]});await SupportMessage.update({isReadByUser:true},{where:{userId:id,courseId:{[Op.in]:enrolledIds},senderRole:"teacher",isReadByUser:false}});}
 }else if(req.user.role==="teacher"&&person.role==="user"){
  const courses=await Course.findAll({where:{createdById:id},attributes:["id"]});
  const ids=courses.map(c=>c.id);
  if(ids.length){const enrollments=await Enrollment.findAll({where:{userId:other,courseId:{[Op.in]:ids},status:["active","completed"]},attributes:["courseId"]});const enrolledIds=enrollments.map(e=>e.courseId);if(enrolledIds.length){courseMessages=await SupportMessage.findAll({where:{userId:other,courseId:{[Op.in]:enrolledIds}},order:[["createdAt","ASC"],["id","ASC"]]});await SupportMessage.update({isReadByTeacher:true},{where:{userId:other,courseId:{[Op.in]:enrolledIds},senderRole:"user",isReadByTeacher:false}});}}
 }
 const directMessages=await DirectMessage.findAll({where:pair(id,other),order:[["createdAt","ASC"],["id","ASC"]]});
 const normalized=courseMessages.map(m=>({...m.toJSON(),id:"course-"+m.id,originalId:m.id,source:"course",courseId:m.courseId,senderId:m.senderId,recipientId:Number(m.senderId)===id?other:id,isRead:Number(m.senderId)===id?true:(req.user.role==="user"?m.isReadByUser:m.isReadByTeacher),reactions:(m.reactions||[]).map(r=>({...r,mine:Number(r.userId)===id}))}));
 const merged=[...normalized,...directMessages.map(m=>visible(m,id))].sort((a,b)=>new Date(a.createdAt)-new Date(b.createdAt)||Number(a.id)-Number(b.id));
 res.json({person,currentUserId:id,messages:merged});
});
exports.send=wrap(async(req,res,id,other)=>{const message=String(req.body.message||"").trim(),sticker=req.body.sticker||null;if(sticker&&!["👍","❤️","😂","👏","🙏","🎉","😊","🔥","💡","✅","🚀","😎"].includes(sticker))return res.status(400).json({message:"Недоступный стикер"});if((!message&&!sticker&&!req.file)||message.length>4000)return res.status(400).json({message:"Некорректное сообщение"});const attachment=req.file?{name:req.file.originalname,data:req.file.buffer.toString("base64"),mime:/\.png$/i.test(req.file.originalname)?"image/png":/\.jpe?g$/i.test(req.file.originalname)?"image/jpeg":/\.webp$/i.test(req.file.originalname)?"image/webp":/\.gif$/i.test(req.file.originalname)?"image/gif":"application/octet-stream"}:null;const m=await DirectMessage.create({senderId:id,recipientId:other,message,sticker,attachment});await Notification.create({userId:other,type:"message",title:"Новое личное сообщение",message:"У вас новое сообщение от "+(req.user.email||"пользователя")+".",link:"/messages/direct/"+id});res.status(201).json({message:visible(m,id)});});
exports.react=wrap(async(req,res,id,other)=>{const emoji=req.body.emoji;if(!["👍","❤️","😂","👏","🙏"].includes(emoji))return res.status(400).json({message:"Недоступная реакция"});const m=await DirectMessage.findOne({where:{...pair(id,other),id:req.params.messageId}});if(!m)return res.status(404).json({message:"Сообщение не найдено"});const reactions=[...(m.reactions||[])],i=reactions.findIndex(r=>Number(r.userId)===id&&r.emoji===emoji);if(i>=0)reactions.splice(i,1);else reactions.push({userId:id,emoji});await m.update({reactions});res.json({message:visible(m,id)});});
exports.threads=async id=>{const rows=await DirectMessage.findAll({where:{[Op.or]:[{senderId:id},{recipientId:id}]},attributes:["id","senderId","recipientId","message","sticker","createdAt","isRead"],order:[["createdAt","DESC"],["id","DESC"]]});const map=new Map();for(const m of rows){const other=Number(m.senderId)===Number(id)?m.recipientId:m.senderId;if(!map.has(other))map.set(other,{key:"direct-"+other,url:"/messages/direct/"+other,title:"Личная переписка",lastMessage:m.sticker?"Стикер":m.message||"Вложение",lastMessageAt:m.createdAt,unreadCount:0});if(Number(m.recipientId)===Number(id)&&!m.isRead)map.get(other).unreadCount++;}const people=await User.findAll({where:{id:[...map.keys()]},attributes:attrs});return people.map(person=>({...map.get(person.id),person,personRole:person.role==="teacher"?"Преподаватель":person.role==="admin"?"Администратор":"Студент"}));};
exports.unread=id=>DirectMessage.count({where:{recipientId:id,isRead:false}});

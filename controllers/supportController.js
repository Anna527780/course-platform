const direct = require("./directMessageController");
"use strict";
const { SupportMessage, User, Notification, Course, Enrollment } = require("../models");
const { fn, col, Op } = require("sequelize");

const myMessages = async (req, res) => {
  try {
    const messages = await SupportMessage.findAll({ where: { userId: req.user.id, courseId: null }, order: [["createdAt", "ASC"]] });
    await SupportMessage.update({ isReadByUser: true }, { where: { userId: req.user.id, courseId: null, senderRole: "admin", isReadByUser: false } });
    res.json({ messages });
  } catch (error) { res.status(500).json({ message: "Не удалось загрузить переписку" }); }
};

const send = async (req, res) => {
  try {
    const message = String(req.body.message || "").trim();
    if (!message || message.length > 4000) return res.status(400).json({ message: "Сообщение должно содержать от 1 до 4000 символов" });
    const saved = await SupportMessage.create({ userId: req.user.id, senderId: req.user.id, senderRole: "user", message, isReadByUser: true, isReadByAdmin: false });
    const admins = await User.findAll({ where: { role: "admin" }, attributes: ["id"] });
    if (admins.length) await Notification.bulkCreate(admins.map(admin => ({ userId: admin.id, type: "support", title: "Новое обращение в техподдержку", message: "Пользователь " + req.user.email + " отправил сообщение в техподдержку.", link: "/messages/support/" + req.user.id })));
    res.status(201).json({ message: saved });
  } catch (error) { res.status(500).json({ message: "Не удалось отправить сообщение" }); }
};

const adminThreads = async (_req, res) => {
  try {
    const users = await User.findAll({ attributes: ["id", "email", "nickname", "role", "avatar"] });
    const rows = await SupportMessage.findAll({ attributes: ["userId", [fn("MAX", col("createdAt")), "lastMessageAt"]], where: { courseId: null }, group: ["userId"], raw: true });
    const latest = new Map(rows.map(row => [Number(row.userId), row.lastMessageAt]));
    const unreadRows = await SupportMessage.findAll({ attributes: ["userId", [fn("COUNT", col("id")), "unread"]], where: { courseId: null, senderRole: "user", isReadByAdmin: false }, group: ["userId"], raw: true });
    const unread = new Map(unreadRows.map(row => [Number(row.userId), Number(row.unread)]));
    const result = users.filter(user => latest.has(user.id)).map(user => ({ ...user.toJSON(), lastMessageAt: latest.get(user.id), unreadCount: unread.get(user.id) || 0 })).sort((a,b) => new Date(b.lastMessageAt)-new Date(a.lastMessageAt));
    res.json({ threads: result });
  } catch (error) { res.status(500).json({ message: "Не удалось загрузить обращения" }); }
};

const adminMessages = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.userId, { attributes: ["id", "email", "nickname", "role"] });
    if (!user) return res.status(404).json({ message: "Пользователь не найден" });
    const messages = await SupportMessage.findAll({ where: { userId: user.id, courseId: null }, order: [["createdAt", "ASC"]] });
    await SupportMessage.update({ isReadByAdmin: true }, { where: { userId: user.id, courseId: null, senderRole: "user", isReadByAdmin: false } });
    res.json({ user, messages });
  } catch (error) { res.status(500).json({ message: "Не удалось загрузить переписку" }); }
};

const adminReply = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.userId);
    const message = String(req.body.message || "").trim();
    if (!user) return res.status(404).json({ message: "Пользователь не найден" });
    if (!message || message.length > 4000) return res.status(400).json({ message: "Сообщение должно содержать от 1 до 4000 символов" });
    const saved = await SupportMessage.create({ userId: user.id, senderId: req.user.id, senderRole: "admin", message, isReadByUser: false, isReadByAdmin: true });
    await Notification.create({ userId: user.id, type: "support", title: "Ответ техподдержки", message: "Администратор ответил на ваше обращение.", link: "/messages/support" });
    res.status(201).json({ message: saved });
  } catch (error) { res.status(500).json({ message: "Не удалось отправить ответ" }); }
};


const courseStudentMessages = async (req, res) => {
  try {
    const course = await Course.findByPk(req.params.courseId);
    if (!course || course.isDeleted) return res.status(404).json({ message: "Курс не найден или удалён" });
    const enrollment = await Enrollment.findOne({ where: { userId: req.user.id, courseId: course.id, status: ["active", "completed"] } });
    if (!enrollment) return res.status(403).json({ message: "Переписка доступна только записанным на курс студентам" });
    if (!course.createdById) return res.status(404).json({ message: "У курса пока не указан преподаватель" });
    const messages = await SupportMessage.findAll({ where: { userId: req.user.id, courseId: course.id }, order: [["createdAt", "ASC"]] });
    const visibleMessages = messages.map(item => ({ ...item.toJSON(), reactions: (item.reactions || []).map(reaction => ({ ...reaction, mine: Number(reaction.userId) === Number(req.user.id) })) }));
    await SupportMessage.update({ isReadByUser: true }, { where: { userId: req.user.id, courseId: course.id, senderRole: "teacher", isReadByUser: false } });
    const teacher = await User.findByPk(course.createdById, { attributes: ["id", "nickname", "email", "avatar"] });
    res.json({ course: { id: course.id, title: course.title }, teacher, messages: visibleMessages });
  } catch (error) { console.error("Course student messages:", error); res.status(500).json({ message: "Не удалось загрузить переписку" }); }
};

const sendCourseStudentMessage = async (req, res) => {
  try {
    const course = await Course.findByPk(req.params.courseId);
    if (!course || course.isDeleted) return res.status(404).json({ message: "Курс не найден или удалён" });
    const enrollment = await Enrollment.findOne({ where: { userId: req.user.id, courseId: course.id, status: ["active", "completed"] } });
    if (!enrollment) return res.status(403).json({ message: "Вы не записаны на этот курс" });
    if (!course.createdById) return res.status(404).json({ message: "У курса пока не указан преподаватель" });
    const message = String(req.body.message || "").trim();
    if ((!message && !req.file && !req.body.sticker) || message.length > 4000) return res.status(400).json({ message: "Сообщение должно содержать от 1 до 4000 символов" });
    const sticker = ["👍","❤️","😂","👏","🙏","🎉","😊","🔥","💡","✅","🚀","😎"].includes(req.body.sticker) ? req.body.sticker : null;
    if (req.body.sticker && !sticker) return res.status(400).json({message:"Недоступный стикер"});
    const attachment = req.file ? {name:req.file.originalname, data:req.file.buffer.toString("base64"), mime: /\.png$/i.test(req.file.originalname) ? "image/png" : /\.jpe?g$/i.test(req.file.originalname) ? "image/jpeg" : /\.webp$/i.test(req.file.originalname) ? "image/webp" : /\.gif$/i.test(req.file.originalname) ? "image/gif" : "application/octet-stream"} : null;
    const saved = await SupportMessage.create({ attachment, sticker, userId: req.user.id, courseId: course.id, senderId: req.user.id, senderRole: "user", message, isReadByUser: true, isReadByAdmin: true, isReadByTeacher: false });
    await Notification.create({ userId: course.createdById, type: "teacher", title: "Новое сообщение от студента", message: "Студент " + (req.user.email || "курса") + " написал вам по курсу «" + course.title + "».", link: "/messages/direct/" + req.user.id });
    res.status(201).json({ message: saved });
  } catch (error) { console.error("Send course student message:", error); res.status(500).json({ message: "Не удалось отправить сообщение" }); }
};

const teacherCourseMessages = async (req, res) => {
  try {
    const course = await Course.findByPk(req.params.courseId);
    if (!course || course.isDeleted) return res.status(404).json({ message: "Курс не найден или удалён" });
    if (req.user.role !== "admin" && Number(course.createdById) !== Number(req.user.id)) return res.status(403).json({ message: "Нет доступа к переписке этого курса" });
    const student = await User.findByPk(req.params.studentId, { attributes: ["id", "nickname", "email", "avatar"] });
    if (!student) return res.status(404).json({ message: "Студент не найден" });
    const enrollment = await Enrollment.findOne({ where: { userId: student.id, courseId: course.id, status: ["active", "completed"] } });
    if (!enrollment) return res.status(404).json({ message: "Студент не записан на этот курс" });
    const messages = await SupportMessage.findAll({ where: { userId: student.id, courseId: course.id }, order: [["createdAt", "ASC"]] });
    const visibleMessages = messages.map(item => ({ ...item.toJSON(), reactions: (item.reactions || []).map(reaction => ({ ...reaction, mine: Number(reaction.userId) === Number(req.user.id) })) }));
    await SupportMessage.update({ isReadByTeacher: true }, { where: { userId: student.id, courseId: course.id, senderRole: "user", isReadByTeacher: false } });
    res.json({ course: { id: course.id, title: course.title }, student, messages: visibleMessages });
  } catch (error) { console.error("Teacher course messages:", error); res.status(500).json({ message: "Не удалось загрузить переписку" }); }
};

const sendTeacherCourseMessage = async (req, res) => {
  try {
    const course = await Course.findByPk(req.params.courseId);
    if (!course || course.isDeleted) return res.status(404).json({ message: "Курс не найден или удалён" });
    if (req.user.role !== "admin" && Number(course.createdById) !== Number(req.user.id)) return res.status(403).json({ message: "Нет доступа к переписке этого курса" });
    const student = await User.findByPk(req.params.studentId);
    if (!student) return res.status(404).json({ message: "Студент не найден" });
    const enrollment = await Enrollment.findOne({ where: { userId: student.id, courseId: course.id, status: ["active", "completed"] } });
    if (!enrollment) return res.status(404).json({ message: "Студент не записан на этот курс" });
    const message = String(req.body.message || "").trim();
    if ((!message && !req.file && !req.body.sticker) || message.length > 4000) return res.status(400).json({ message: "Сообщение должно содержать от 1 до 4000 символов" });
    const sticker = ["👍","❤️","😂","👏","🙏","🎉","😊","🔥","💡","✅","🚀","😎"].includes(req.body.sticker) ? req.body.sticker : null;
    if (req.body.sticker && !sticker) return res.status(400).json({message:"Недоступный стикер"});
    const attachment = req.file ? {name:req.file.originalname, data:req.file.buffer.toString("base64"), mime: /\.png$/i.test(req.file.originalname) ? "image/png" : /\.jpe?g$/i.test(req.file.originalname) ? "image/jpeg" : /\.webp$/i.test(req.file.originalname) ? "image/webp" : /\.gif$/i.test(req.file.originalname) ? "image/gif" : "application/octet-stream"} : null;
    const saved = await SupportMessage.create({ attachment, sticker, userId: student.id, courseId: course.id, senderId: req.user.id, senderRole: "teacher", message, isReadByUser: false, isReadByAdmin: true, isReadByTeacher: true });
    await Notification.create({ userId: student.id, type: "teacher", title: "Сообщение от преподавателя", message: "Преподаватель ответил вам по курсу «" + course.title + "».", link: "/messages/direct/" + student.id });
    res.status(201).json({ message: saved });
  } catch (error) { console.error("Send teacher course message:", error); res.status(500).json({ message: "Не удалось отправить сообщение" }); }
};


const unreadCount = async (req, res) => {
  try {
    const role = req.user.role;
    let count = 0;
    let courseCounts = {};
    if (role === "user") {
      const [supportUnread, courseRows] = await Promise.all([
        SupportMessage.count({ where: { userId: req.user.id, courseId: null, senderRole: "admin", isReadByUser: false } }),
        SupportMessage.findAll({
          attributes: ["courseId", [fn("COUNT", col("id")), "unread"]],
          where: { userId: req.user.id, courseId: { [Op.ne]: null }, senderRole: "teacher", isReadByUser: false },
          group: ["courseId"], raw: true,
        }),
      ]);
      courseCounts = Object.fromEntries(courseRows.map(row => [row.courseId, Number(row.unread)]));
      count = supportUnread + Object.values(courseCounts).reduce((sum, value) => sum + value, 0);
    } else if (role === "teacher") {
      const [supportUnread, courses] = await Promise.all([
        SupportMessage.count({ where: { userId: req.user.id, courseId: null, senderRole: "admin", isReadByUser: false } }),
        Course.findAll({ where: { createdById: req.user.id }, attributes: ["id"], raw: true }),
      ]);
      const courseIds = courses.map(course => course.id);
      const courseUnread = courseIds.length ? await SupportMessage.count({
        where: { courseId: { [Op.in]: courseIds }, senderRole: "user", isReadByTeacher: false },
      }) : 0;
      count = supportUnread + courseUnread;
    } else if (role === "admin") {
      count = await SupportMessage.count({ where: { courseId: null, senderRole: "user", isReadByAdmin: false } });
    }
    count += await direct.unread(req.user.id);
    res.json({ count, courseCounts });
  } catch (error) {
    console.error("Support unread count error:", error);
    res.status(500).json({ message: "Не удалось загрузить счётчик непрочитанных сообщений" });
  }
};



const toggleCourseMessageReaction = async (req, res) => {
  try {
    const allowed = ["👍", "❤️", "😂", "👏", "🙏"];
    const emoji = String(req.body.emoji || "");
    if (!allowed.includes(emoji)) return res.status(400).json({ message: "Эта реакция недоступна" });
    const course = await Course.findByPk(req.params.courseId);
    if (!course || course.isDeleted) return res.status(404).json({ message: "Курс не найден" });
    const isTeacher = req.user.role === "teacher" || req.user.role === "admin";
    let studentId;
    if (isTeacher) {
      if (req.user.role !== "admin" && Number(course.createdById) !== Number(req.user.id)) return res.status(403).json({ message: "Нет доступа к курсу" });
      studentId = Number(req.params.studentId);
      const enrollment = await Enrollment.findOne({ where: { userId: studentId, courseId: course.id, status: ["active", "completed"] } });
      if (!enrollment) return res.status(404).json({ message: "Студент не записан на этот курс" });
    } else {
      studentId = Number(req.user.id);
      const enrollment = await Enrollment.findOne({ where: { userId: studentId, courseId: course.id, status: ["active", "completed"] } });
      if (!enrollment) return res.status(403).json({ message: "Вы не записаны на этот курс" });
    }
    const message = await SupportMessage.findOne({ where: { id: req.params.messageId, userId: studentId, courseId: course.id } });
    if (!message) return res.status(404).json({ message: "Сообщение не найдено" });
    const reactions = Array.isArray(message.reactions) ? [...message.reactions] : [];
    const existing = reactions.findIndex(item => Number(item.userId) === Number(req.user.id) && item.emoji === emoji);
    if (existing >= 0) reactions.splice(existing, 1);
    else reactions.push({ userId: Number(req.user.id), emoji });
    await message.update({ reactions });
    res.json({ message: { ...message.toJSON(), reactions: reactions.map(item => ({ ...item, mine: Number(item.userId) === Number(req.user.id) })) } });
  } catch (error) {
    console.error("Toggle course message reaction:", error);
    res.status(500).json({ message: "Не удалось сохранить реакцию" });
  }
};


const inbox = async (req,res) => {
 try{
  const {id,role}=req.user,threads=[];
  const attrs=["id","nickname","email","avatar","role"];
  if(role==="admin"){
   const rows=await SupportMessage.findAll({where:{courseId:null},attributes:["userId"],group:["userId"],raw:true});
   const users=await User.findAll({where:{id:rows.map(r=>r.userId)},attributes:attrs});
   await Promise.all(users.map(async person=>{
    const where={userId:person.id,courseId:null};
    const [last,unreadCount]=await Promise.all([
     SupportMessage.findOne({where,order:[["createdAt","DESC"],["id","DESC"]]}),
     SupportMessage.count({where:{...where,senderRole:"user",isReadByAdmin:false}})
    ]);
    if(last)threads.push({key:"support-"+person.id,person,title:"Техподдержка",url:"/messages/support/"+person.id,personRole:"",unreadCount,lastMessage:last.sticker?"Стикер":last.attachment?"Вложение":last.message,lastMessageAt:last.createdAt});
   }));
   const adminDirect=await direct.threads(id);threads.push(...adminDirect.map(t=>({...t,key:"person-"+t.person.id,url:"/messages/direct/"+t.person.id})));
  }else{
   const supportWhere={userId:id,courseId:null};
   const [supportLast,supportUnread]=await Promise.all([
    SupportMessage.findOne({where:supportWhere,order:[["createdAt","DESC"],["id","DESC"]]}),
    SupportMessage.count({where:{...supportWhere,senderRole:"admin",isReadByUser:false}})
   ]);
   if(role==="user"&&supportLast)threads.push({key:"support",person:{nickname:"Техподдержка"},title:"Связь с администратором",url:"/messages/support",personRole:"",unreadCount:supportUnread,lastMessage:supportLast.sticker?"Стикер":supportLast.attachment?"Вложение":supportLast.message,lastMessageAt:supportLast.createdAt});
   if(role==="teacher"&&supportLast)threads.push({key:"support",person:{nickname:"Техподдержка"},title:"Связь с администратором",url:"/messages/support",personRole:"",unreadCount:supportUnread,lastMessage:supportLast.sticker?"Стикер":supportLast.attachment?"Вложение":supportLast.message,lastMessageAt:supportLast.createdAt});
   const grouped=new Map();
   if(role==="user"){
    const enrollments=await Enrollment.findAll({where:{userId:id,status:["active","completed"]},attributes:["courseId"]});
    const courseIds=[...new Set(enrollments.map(e=>e.courseId))];
    const courses=courseIds.length?await Course.findAll({where:{id:courseIds},attributes:["id","title","createdById"]}):[];
    for(const course of courses){if(!course.createdById)continue;const item=grouped.get(course.createdById)||{personId:course.createdById,studentId:id,courseIds:[],titles:[]};item.courseIds.push(course.id);item.titles.push(course.title);grouped.set(course.createdById,item);}
   }else if(role==="teacher"){
    const courses=await Course.findAll({where:{createdById:id},attributes:["id","title"]});
    const courseIds=courses.map(c=>c.id);
    const enrollments=courseIds.length?await Enrollment.findAll({where:{courseId:{[Op.in]:courseIds},status:["active","completed"]},attributes:["userId","courseId"]}):[];
    for(const e of enrollments){const item=grouped.get(e.userId)||{personId:e.userId,studentId:e.userId,courseIds:[],titles:[]};item.courseIds.push(e.courseId);item.titles.push(courses.find(c=>Number(c.id)===Number(e.courseId))?.title);grouped.set(e.userId,item);}
   }
   const directThreads=await direct.threads(id),directByPerson=new Map(directThreads.map(t=>[Number(t.person.id),t]));
   const people=grouped.size?await User.findAll({where:{id:[...grouped.keys()]},attributes:attrs}):[];
   for(const person of people){
    const group=grouped.get(person.id),uniqueIds=[...new Set(group.courseIds)];
    const where={userId:group.studentId,courseId:{[Op.in]:uniqueIds}};
    const [last,unreadCount]=await Promise.all([
     SupportMessage.findOne({where,order:[["createdAt","DESC"],["id","DESC"]]}),
     SupportMessage.count({where:{...where,...(role==="teacher"?{senderRole:"user",isReadByTeacher:false}:{senderRole:"teacher",isReadByUser:false})}})
    ]);
    const directThread=directByPerson.get(Number(person.id));
    if(!last&&!directThread)continue;
    const latestDirect=directThread?.lastMessageAt&&(!last||new Date(directThread.lastMessageAt)>new Date(last.createdAt));
    threads.push({key:"person-"+person.id,person,title:"Личная переписка",url:"/messages/direct/"+person.id,personRole:role==="user"?"Преподаватель":"Студент",unreadCount:unreadCount+(directThread?.unreadCount||0),lastMessage:latestDirect?directThread.lastMessage:last?(last.sticker?"Стикер":last.attachment?"Вложение":last.message):directThread?.lastMessage,lastMessageAt:latestDirect?directThread.lastMessageAt:last?.createdAt||directThread?.lastMessageAt});
   }
   for(const t of directThreads){if(!grouped.has(Number(t.person.id)))threads.push({...t,key:"person-"+t.person.id,url:"/messages/direct/"+t.person.id});}
  }
  threads.sort((a,b)=>new Date(b.lastMessageAt||0)-new Date(a.lastMessageAt||0));
  res.json({threads});
 }catch(error){console.error("Inbox:",error);res.status(500).json({message:"Не удалось загрузить диалоги"});}
};
module.exports = { inbox, myMessages, send, adminThreads, adminMessages, adminReply, courseStudentMessages, sendCourseStudentMessage, teacherCourseMessages, sendTeacherCourseMessage, unreadCount, toggleCourseMessageReaction };

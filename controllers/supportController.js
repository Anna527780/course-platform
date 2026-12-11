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
    if (admins.length) await Notification.bulkCreate(admins.map(admin => ({ userId: admin.id, type: "support", title: "Новое обращение в техподдержку", message: "Пользователь " + req.user.email + " отправил сообщение в техподдержку.", link: "/admin/users" })));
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
    await Notification.create({ userId: course.createdById, type: "teacher", title: "Новое сообщение от студента", message: "Студент " + (req.user.email || "курса") + " написал вам по курсу «" + course.title + "».", link: "/teacher/courses/" + course.id + "/students/" + req.user.id + "/chat" });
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
    await Notification.create({ userId: student.id, type: "teacher", title: "Сообщение от преподавателя", message: "Преподаватель ответил вам по курсу «" + course.title + "».", link: "/learn/" + course.id + "/chat" });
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
    if (role !== "admin") count += await direct.unread(req.user.id);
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
  try {
    const {id,role}=req.user;
    const threads=[];
    const add=async (where,person,title,url,readField,senderRole, key)=>{
      const [last,unreadCount]=await Promise.all([
        SupportMessage.findOne({where,order:[["createdAt","DESC"],["id","DESC"]]}),
        SupportMessage.count({where:{...where,senderRole,[readField]:false}})
      ]);
      threads.push({key,person,title,url,personRole: key.startsWith("course-") ? (role==="user"?"Преподаватель":"Студент") : "",unreadCount,lastMessage:last?.sticker?"Стикер":last?.attachment?"Вложение":last?.message||"",lastMessageAt:last?.createdAt||null});
    };
    const attrs=["id","nickname","email","avatar"];
    if(role==="admin"){
      const rows=await SupportMessage.findAll({where:{courseId:null},attributes:["userId"],group:["userId"],raw:true});
      const users=await User.findAll({where:{id:rows.map(r=>r.userId)},attributes:attrs});
      await Promise.all(users.map(u=>add({userId:u.id,courseId:null},u,"Техподдержка","/messages/support/"+u.id,"isReadByAdmin","user","support-"+u.id)));
    }else{
      await add({userId:id,courseId:null},{nickname:"Техподдержка"},"Связь с администратором","/messages/support","isReadByUser","admin","support");
      const courses=await Course.findAll({where:{isDeleted:false,...(role==="teacher"?{createdById:id}:{})},attributes:["id","title","createdById"]});
      const map=new Map(courses.map(c=>[c.id,c]));
      const enrollments=await Enrollment.findAll({where:{status:["active","completed"],courseId:courses.map(c=>c.id),...(role==="user"?{userId:id}:{})}});
      const ids=[...new Set(enrollments.map(e=>role==="teacher"?e.userId:map.get(e.courseId)?.createdById).filter(Boolean))];
      const users=await User.findAll({where:{id:ids},attributes:attrs});
      const people=new Map(users.map(u=>[u.id,u]));
      await Promise.all(enrollments.map(e=>{
        const c=map.get(e.courseId),p=people.get(role==="teacher"?e.userId:c?.createdById);
        if(!c||!p)return;
        return add({userId:e.userId,courseId:c.id},p,c.title,role==="teacher"?"/teacher/courses/"+c.id+"/students/"+e.userId+"/chat":"/learn/"+c.id+"/chat",role==="teacher"?"isReadByTeacher":"isReadByUser",role==="teacher"?"user":"teacher","course-"+c.id+"-"+e.userId);
      }));
    }
    if (role !== "admin") threads.push(...await direct.threads(id));
    threads.sort((a,b)=>new Date(b.lastMessageAt||0)-new Date(a.lastMessageAt||0));
    res.json({threads});
  }catch(error){console.error("Inbox:",error);res.status(500).json({message:"Не удалось загрузить диалоги"});}
};

module.exports = { inbox, myMessages, send, adminThreads, adminMessages, adminReply, courseStudentMessages, sendCourseStudentMessage, teacherCourseMessages, sendTeacherCourseMessage, unreadCount, toggleCourseMessageReaction };

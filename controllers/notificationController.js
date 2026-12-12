const { Notification, Course, Lesson, Test, User, Enrollment } = require("../models");

const pendingModeration = async (user) => {
  if (user.role !== "admin") return [];
  const groups = [
    [Course, { reviewStatus: "pending", deletionRequestStatus: null }, "courses", "Курс ожидает публикации"],
    [Lesson, { reviewStatus: "pending" }, "lessons", "Урок ожидает публикации"],
    [Test, { reviewStatus: "pending" }, "tests", "Тест ожидает публикации"],
    [Course, { deletionRequestStatus: "pending" }, "deletions", "Запрос на удаление курса"],
    [Lesson, { deletionRequestStatus: "pending" }, "lesson-deletions", "Запрос на удаление урока"],
    [Test, { deletionRequestStatus: "pending" }, "test-deletions", "Запрос на удаление теста"],
  ];
  const rows = await Promise.all(groups.map(async ([Model, where, key, title]) =>
    (await Model.findAll({ where: { ...where, isDeleted: false }, attributes: ["id", "title", "updatedAt"] })).map(item => ({
      id: "pending-" + key + "-" + item.id, type: "moderation", title,
      message: "«" + item.title + "» — ожидает решения администратора.",
      createdAt: item.updatedAt, link: "/admin", isRead: false, pending: true,
    }))
  ));
  return rows.flat().sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
};

const list = async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    const notifications = await Notification.findAll({
      where: { userId: req.user.id },
      order: [["createdAt", "DESC"]],
      limit: 100,
    });
    const cleanNotifications = await Promise.all(notifications.map(async (item) => {
      const data = item.toJSON();
      data.message = String(data.message || "").replace(/\[course:\d+:deleted\]\s*/g, "");
      if (req.user.role === "admin" && data.type === "support" && ["/admin/users","/messages","/admin/support"].includes(data.link)) {
        const email = data.message.match(/^Пользователь (\S+) отправил сообщение в техподдержку\./)?.[1];
        const sender = email ? await User.findOne({where:{email},attributes:["id"]}) : null;
        data.link = sender ? "/messages/support/" + sender.id : "/admin/support";
      }
      if (req.user.role === "admin" && data.type === "certificate" && data.link?.startsWith("/admin/users")) {
        const match = data.message.match(/студенту (.+?) за курс «(.+?)»/) || data.message.match(/Студент (.+?) завершил курс «(.+?)»/);
        if (match) {
          const candidates = await Enrollment.findAll({where:{status:"completed"},include:[{model:User,as:"student",attributes:["id","email","nickname"]},{model:Course,as:"course",where:{title:match[2]}}]});
          const matches = candidates.filter(e => e.student?.email === match[1] || e.student?.nickname === match[1]);
          data.link = matches.length === 1 ? "/admin/certificates?userId="+matches[0].userId+"&courseId="+matches[0].courseId : "/admin/certificates";
        } else data.link = "/admin/certificates";
      }
      return data;
    }));
    const pending = await pendingModeration(req.user);
    res.json({ notifications: [...pending, ...cleanNotifications], unreadCount: pending.length + notifications.filter(item => !item.isRead).length });
  } catch (error) {
    console.error("Notification list:", error);
    res.status(500).json({ message: "Не удалось загрузить уведомления" });
  }
};

const unreadCount = async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    const count = await Notification.count({ where: { userId: req.user.id, isRead: false } });
    res.json({ count: count + (await pendingModeration(req.user)).length });
  } catch (error) {
    console.error("Notification count:", error);
    res.status(500).json({ message: "Не удалось проверить уведомления" });
  }
};

const markRead = async (req, res) => {
  try {
    const notification = await Notification.findOne({ where: { id: req.params.id, userId: req.user.id } });
    if (!notification) return res.status(404).json({ message: "Уведомление не найдено" });
    if (!notification.isRead) await notification.update({ isRead: true });
    res.json({ notification });
  } catch (error) {
    res.status(500).json({ message: "Не удалось отметить уведомление прочитанным" });
  }
};

const markAllRead = async (req, res) => {
  try {
    await Notification.update({ isRead: true }, { where: { userId: req.user.id, isRead: false } });
    res.json({ message: "Все уведомления отмечены прочитанными" });
  } catch (error) {
    res.status(500).json({ message: "Не удалось обновить уведомления" });
  }
};

const remove = async (req,res) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({message:"Активную заявку необходимо рассмотреть"});
    await Notification.destroy({where:{id:req.params.id,userId:req.user.id}});
    res.json({success:true});
  } catch(error) {res.status(500).json({message:"Не удалось удалить уведомление"});}
};
const clear = async (req,res) => {
  try {
    await Notification.destroy({where:{userId:req.user.id}});
    res.json({success:true});
  } catch(error) {res.status(500).json({message:"Не удалось очистить уведомления"});}
};
module.exports = { list, unreadCount, markRead, markAllRead, remove, clear };

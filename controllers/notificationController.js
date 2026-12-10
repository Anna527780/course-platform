const { Notification } = require("../models");

const list = async (req, res) => {
  try {
    const notifications = await Notification.findAll({
      where: { userId: req.user.id },
      order: [["createdAt", "DESC"]],
      limit: 100,
    });
    const cleanNotifications = notifications.map((item) => {
      const data = item.toJSON();
      data.message = String(data.message || "").replace(/\\[course:\\d+:deleted\\]\\s*/g, "");
      return data;
    });
    res.json({ notifications: cleanNotifications, unreadCount: notifications.filter(item => !item.isRead).length });
  } catch (error) {
    res.status(500).json({ message: "Не удалось загрузить уведомления" });
  }
};

const unreadCount = async (req, res) => {
  try {
    const count = await Notification.count({ where: { userId: req.user.id, isRead: false } });
    res.json({ count });
  } catch (error) {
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

module.exports = { list, unreadCount, markRead, markAllRead };

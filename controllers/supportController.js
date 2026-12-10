"use strict";
const { SupportMessage, User, Notification } = require("../models");
const { Op, fn, col } = require("sequelize");

const myMessages = async (req, res) => {
  try {
    const messages = await SupportMessage.findAll({ where: { userId: req.user.id }, order: [["createdAt", "ASC"]] });
    await SupportMessage.update({ isReadByUser: true }, { where: { userId: req.user.id, senderRole: "admin", isReadByUser: false } });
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
    const rows = await SupportMessage.findAll({ attributes: ["userId", [fn("MAX", col("createdAt")), "lastMessageAt"]], group: ["userId"], raw: true });
    const latest = new Map(rows.map(row => [Number(row.userId), row.lastMessageAt]));
    const unreadRows = await SupportMessage.findAll({ attributes: ["userId", [fn("COUNT", col("id")), "unread"]], where: { senderRole: "user", isReadByAdmin: false }, group: ["userId"], raw: true });
    const unread = new Map(unreadRows.map(row => [Number(row.userId), Number(row.unread)]));
    const result = users.filter(user => latest.has(user.id)).map(user => ({ ...user.toJSON(), lastMessageAt: latest.get(user.id), unreadCount: unread.get(user.id) || 0 })).sort((a,b) => new Date(b.lastMessageAt)-new Date(a.lastMessageAt));
    res.json({ threads: result });
  } catch (error) { res.status(500).json({ message: "Не удалось загрузить обращения" }); }
};

const adminMessages = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.userId, { attributes: ["id", "email", "nickname", "role"] });
    if (!user) return res.status(404).json({ message: "Пользователь не найден" });
    const messages = await SupportMessage.findAll({ where: { userId: user.id }, order: [["createdAt", "ASC"]] });
    await SupportMessage.update({ isReadByAdmin: true }, { where: { userId: user.id, senderRole: "user", isReadByAdmin: false } });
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
    await Notification.create({ userId: user.id, type: "support", title: "Ответ техподдержки", message: "Администратор ответил на ваше обращение.", link: "/profile/support" });
    res.status(201).json({ message: saved });
  } catch (error) { res.status(500).json({ message: "Не удалось отправить ответ" }); }
};

module.exports = { myMessages, send, adminThreads, adminMessages, adminReply };

const { User, Notification } = require("../models");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const register = async (req, res) => {
  try {
    const { email, password, role = "student" } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        error: "Неверные данные",
        message: "Email и пароль обязательны",
      });
    }

    if (!["student", "teacher"].includes(role)) {
      return res.status(400).json({
        error: "Неверная роль",
        message: "При регистрации можно выбрать студента или преподавателя",
      });
    }

    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      return res.status(409).json({
        error: "Конфликт",
        message: "Пользователь с таким email уже существует",
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const newUser = await User.create({ email, passwordHash, role: role === "teacher" ? "teacher" : "user" });

    await Notification.create({ userId: newUser.id, type: "system", title: "Аккаунт создан", message: "Добро пожаловать на Course Platform! Ваш аккаунт успешно зарегистрирован.", link: "/profile" });

    res.status(201).json({
      message: "Пользователь успешно зарегистрирован",
      user: {
        id: newUser.id,
        email: newUser.email,
        role: newUser.role,
      },
    });
  } catch (error) {
    res.status(500).json({
      error: "Ошибка при регистрации",
      message: error.message,
    });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        error: "Неверные данные",
        message: "Email и пароль обязательны",
      });
    }

    const user = await User.findOne({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({
        error: "Ошибка входа",
        message: "Неверный email или пароль",
      });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "1h" },
    );

    res.json({
      message: "Вход выполнен успешно",
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    res.status(500).json({
      error: "Ошибка при входе",
      message: error.message,
    });
  }
};

const getProfile = async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: ["id", "email", "role", "nickname", "bio", "avatar", "certificateNameRu", "certificateNameEn", "createdAt"],
    });

    if (!user) {
      return res.status(404).json({
        error: "Пользователь не найден",
        message: "Пользователь с таким ID не существует",
      });
    }

    res.json({ message: "Данные текущего пользователя", user });
  } catch (error) {
    res.status(500).json({
      error: "Ошибка при получении профиля",
      message: error.message,
    });
  }
};

const updateProfile = async (req, res) => {
  try {
    const { nickname, bio, avatar, certificateNameRu, certificateNameEn } = req.body;
    const user = await User.findByPk(req.user.id);

    if (!user) {
      return res.status(404).json({ message: "Пользователь не найден" });
    }

    user.nickname = nickname !== undefined ? nickname : user.nickname;
    user.bio = bio !== undefined ? bio : user.bio;
    user.avatar = avatar !== undefined ? avatar : user.avatar;
    if (certificateNameRu !== undefined) user.certificateNameRu = String(certificateNameRu).trim().slice(0, 160);
    if (certificateNameEn !== undefined) user.certificateNameEn = String(certificateNameEn).trim().slice(0, 160);
    await user.save();

    res.json({
      message: "Профиль обновлен",
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        nickname: user.nickname,
        bio: user.bio,
        avatar: user.avatar,
        certificateNameRu: user.certificateNameRu,
        certificateNameEn: user.certificateNameEn,
      },
    });
  } catch (error) {
    res.status(500).json({
      error: "Ошибка при обновлении",
      message: error.message,
    });
  }
};

const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ message: "Заполните все поля пароля" });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ message: "Новый пароль должен содержать не менее 8 символов" });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: "Новый пароль и подтверждение не совпадают" });
    }
    if (currentPassword === newPassword) {
      return res.status(400).json({ message: "Новый пароль должен отличаться от текущего" });
    }

    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).json({ message: "Пользователь не найден" });
    const validPassword = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!validPassword) return res.status(400).json({ message: "Текущий пароль указан неверно" });

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();
    await Notification.create({ userId: user.id, type: "security", title: "Пароль изменён", message: "Пароль вашего аккаунта Course Platform был успешно изменён. Если это сделали не вы, обратитесь к администратору.", link: "/profile/security" });
    return res.json({
      message: "Пароль успешно изменён",
      note: "Текущая сессия остаётся активной. Для завершения других сессий выйдите из аккаунта на соответствующих устройствах.",
    });
  } catch (error) {
    console.error("Change password error:", error);
    return res.status(500).json({ message: "Не удалось изменить пароль" });
  }
};

const updateUserRole = async (req, res) => {
  try {
    const { role } = req.body;
    const allowedRoles = ["user", "teacher", "admin"];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        message: "Роль должна быть user, teacher или admin",
      });
    }

    const user = await User.findByPk(req.params.id);
    if (!user) {
      return res.status(404).json({ message: "Пользователь не найден" });
    }

    const previousRole = user.role;
    user.role = role;
    await user.save();
    if (previousRole !== role) {
      await Notification.create({
        userId: user.id,
        type: "system",
        title: "Изменена роль аккаунта",
        message: `Администратор изменил роль вашего аккаунта: ${role === "teacher" ? "преподаватель" : role === "admin" ? "администратор" : "студент"}.`,
        link: "/profile",
      });
    }

    res.json({
      message: "Роль пользователя обновлена",
      user: { id: user.id, email: user.email, role: user.role },
      note: "Пользователю необходимо войти заново, чтобы получить JWT с новой ролью",
    });
  } catch (error) {
    res.status(500).json({
      error: "Ошибка при изменении роли",
      message: error.message,
    });
  }
};

module.exports = {
  register,
  login,
  getProfile,
  updateProfile,
  changePassword,
  updateUserRole,
};

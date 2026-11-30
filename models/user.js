"use strict";
const { Model } = require("sequelize");
module.exports = (sequelize, DataTypes) => {
  class User extends Model {
    static associate(models) {}
  }
  User.init(
    {
      email: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
        validate: { isEmail: true },
      },
      passwordHash: { type: DataTypes.STRING, allowNull: false },
      role: { type: DataTypes.STRING, defaultValue: "user", allowNull: false },
      nickname: { type: DataTypes.STRING, defaultValue: "" }, // Одно поле для ника
      bio: { type: DataTypes.TEXT, defaultValue: "" },
      avatar: { type: DataTypes.STRING, defaultValue: "" },
    },
    { sequelize, modelName: "User" },
  );
  return User;
};

"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class User extends Model {
    static associate(models) {
      User.hasMany(models.Course, { foreignKey: "createdById", as: "createdCourses" });
      User.hasMany(models.Enrollment, { foreignKey: "userId", as: "enrollments" });
      User.hasMany(models.DemoPurchase, { foreignKey: "userId", as: "demoPurchases" });
    }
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
      role: {
        type: DataTypes.STRING,
        defaultValue: "user",
        allowNull: false,
        validate: { isIn: [["user", "admin", "teacher"]] },
      },
      nickname: { type: DataTypes.STRING, defaultValue: "" },
      bio: { type: DataTypes.TEXT, defaultValue: "" },
      avatar: { type: DataTypes.STRING, defaultValue: "" },
      certificateNameRu: { type: DataTypes.STRING(160), allowNull: false, defaultValue: "" },
      certificateNameEn: { type: DataTypes.STRING(160), allowNull: false, defaultValue: "" },
    },
    { sequelize, modelName: "User" },
  );

  return User;
};

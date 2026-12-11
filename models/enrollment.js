"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class Enrollment extends Model {
    static associate(models) {
      Enrollment.belongsTo(models.User, { foreignKey: "userId", as: "student" });
      Enrollment.belongsTo(models.Course, { foreignKey: "courseId", as: "course" });
      Enrollment.hasMany(models.LessonProgress, { foreignKey: "enrollmentId", as: "lessonProgress" });
      Enrollment.hasMany(models.TestAttempt, { foreignKey: "enrollmentId", as: "testAttempts" });
    }
  }

  Enrollment.init({
    userId: { type: DataTypes.INTEGER, allowNull: false },
    courseId: { type: DataTypes.INTEGER, allowNull: false },
    status: { type: DataTypes.ENUM("active", "completed", "cancelled"), allowNull: false, defaultValue: "active" },
    isHidden: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    enrolledAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    completedAt: { type: DataTypes.DATE, allowNull: true },
    certificateRequestedAt: { type: DataTypes.DATE, allowNull: true }
  }, { sequelize, modelName: "Enrollment", indexes: [{ unique: true, fields: ["userId", "courseId"] }] });

  return Enrollment;
};

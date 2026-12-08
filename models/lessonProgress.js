"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class LessonProgress extends Model {
    static associate(models) {
      LessonProgress.belongsTo(models.Enrollment, { foreignKey: "enrollmentId", as: "enrollment" });
      LessonProgress.belongsTo(models.Lesson, { foreignKey: "lessonId", as: "lesson" });
    }
  }

  LessonProgress.init({
    enrollmentId: { type: DataTypes.INTEGER, allowNull: false },
    lessonId: { type: DataTypes.INTEGER, allowNull: false },
    completedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW }
  }, { sequelize, modelName: "LessonProgress", indexes: [{ unique: true, fields: ["enrollmentId", "lessonId"] }] });

  return LessonProgress;
};

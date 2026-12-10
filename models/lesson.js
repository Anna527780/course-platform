"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class Lesson extends Model {
    static associate(models) {
      Lesson.belongsTo(models.Course, { foreignKey: "courseId", as: "course" });
      Lesson.hasMany(models.LessonProgress, { foreignKey: "lessonId", as: "progressRecords" });
      Lesson.hasMany(models.Test, { foreignKey: "lessonId", as: "tests" });
    }
  }

  Lesson.init({
    courseId: { type: DataTypes.INTEGER, allowNull: false },
    title: { type: DataTypes.STRING(200), allowNull: false },
    textContent: { type: DataTypes.TEXT, allowNull: true },
    imageUrl: { type: DataTypes.STRING, allowNull: true },
    inlineImages: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
    videoUrl: { type: DataTypes.STRING, allowNull: true },
    position: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    isPublished: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    isDeleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    reviewStatus: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "approved" },
    moderationComment: { type: DataTypes.TEXT, allowNull: true },
    deletionRequestStatus: { type: DataTypes.STRING(20), allowNull: true, defaultValue: null },
    deletionReason: { type: DataTypes.TEXT, allowNull: true }
  }, { sequelize, modelName: "Lesson", indexes: [{ unique: true, fields: ["courseId", "position"] }] });

  return Lesson;
};

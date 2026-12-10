"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class Test extends Model {
    static associate(models) {
      Test.belongsTo(models.Course, { foreignKey: "courseId", as: "course" });
      Test.belongsTo(models.Lesson, { foreignKey: "lessonId", as: "lesson" });
      Test.hasMany(models.Question, { foreignKey: "testId", as: "questions", onDelete: "CASCADE" });
      Test.hasMany(models.TestAttempt, { foreignKey: "testId", as: "attempts" });
    }
  }

  Test.init({
    courseId: { type: DataTypes.INTEGER, allowNull: false },
    lessonId: { type: DataTypes.INTEGER, allowNull: true },
    title: { type: DataTypes.STRING(200), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    passingScore: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 60, validate: { min: 0, max: 100 } },
    maxAttempts: { type: DataTypes.INTEGER, allowNull: true },
    isPublished: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    isDeleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    reviewStatus: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "approved" },
    moderationComment: { type: DataTypes.TEXT, allowNull: true },
    deletionRequestStatus: { type: DataTypes.STRING(20), allowNull: true, defaultValue: null },
    deletionReason: { type: DataTypes.TEXT, allowNull: true }
  }, { sequelize, modelName: "Test" });

  return Test;
};
